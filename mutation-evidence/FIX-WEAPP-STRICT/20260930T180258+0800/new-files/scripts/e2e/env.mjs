/**
 * E2E 运行环境：配置读取、环境自检、automator 加载。
 *
 * 自检（--check）不启动微信开发者工具，只验证跑真实回归所需的外部条件，
 * 让「环境没准备好」和「页面回归失败」两类问题在输出上可区分。
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PROJECT_ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)))

export const DEFAULTS = Object.freeze({
  devtoolsCli: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
  weappDist: '../weapp-dist',
  redisContainer: 'study-redis',
  shotsDir: '.e2e-shots',
  apiDocsUrl: 'http://localhost:2097/v3/api-docs',
  /**
   * 登录前置的会话探测地址，必须和 dev 构建实际打到的后端一致（`config/dev.ts` 里
   * `API_BASE = http://localhost:2097`）。用隧道/局域网构建跑回归时同步覆盖
   * `E2E_API_BASE`，否则探测会打到另一个后端、把「会话有效」判成假红或假绿。
   */
  apiBase: 'http://localhost:2097',
  automatorTimeoutMs: 180_000,
  launchSettleMs: 4000,
  redisTimeoutMs: 10_000,
  apiTimeoutMs: 5000,
  elementTimeoutMs: 8000,
  requestTimeoutMs: 25_000,
  pollIntervalMs: 300,
  /** 单次跨进程调用上限；防止自动化连接卡死时整轮回归静默挂住。 */
  callTimeoutMs: 30_000,
  /** 断开 IDE 连接的兜底上限（模拟器已死时 close 会永不返回）。 */
  closeTimeoutMs: 10_000,
  /** 连上之后探活的上限。 */
  probeTimeoutMs: 20_000,
  /** reLaunch 后等页面首帧数据落地；分包冷启动比页内跳转慢。 */
  openSettleMs: 2500
})

/**
 * 场景数据：写死在 dev 库的种子数据上，全部可用环境变量覆盖。
 * 换一套测试数据不需要改代码，也不需要改场景。
 */
export const FIXTURES = Object.freeze({
  courseCode: 'math',
  courseTitle: '数学',
  /** 首页免费课程导航独立配置；数学当前属于精选课程。 */
  navigationCourseCode: 'en',
  /** 掌握程度五档回归用到的知识点 id，见 AGENTS.md「微信开发者工具 E2E 回归」。 */
  pointStablePass: '55',
  pointPreliminaryPass: '61',
  pointNeedStrengthen: '53',
  /** 留空则由模块练习场景从知识点树接口响应里运行时发现。 */
  moduleChapterId: '',
  specialtyName: '',
  realYear: '',
  mockDifficulty: ''
})

const toPath = (value, fallback) => {
  const candidate = value?.trim() || fallback
  return isAbsolute(candidate) ? candidate : resolve(PROJECT_ROOT, candidate)
}

const toNumber = (value, fallback) => {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : fallback
}

const toFixtures = () => {
  const env = process.env
  /** @type {Record<string, string>} */
  const fixtures = {}
  for (const [key, fallback] of Object.entries(FIXTURES)) {
    const envName = `E2E_${key.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`
    fixtures[key] = String(env[envName] ?? fallback ?? '').trim()
  }
  return fixtures
}

export function readConfig() {
  const env = process.env
  return {
    studentMobile: env.STUDENT_MOBILE?.trim() || '',
    devtoolsCli: env.WEAPP_DEVTOOLS_CLI?.trim() || DEFAULTS.devtoolsCli,
    weappDist: toPath(env.WEAPP_DIST, DEFAULTS.weappDist),
    redisContainer: env.REDIS_CONTAINER?.trim() || DEFAULTS.redisContainer,
    shotsDir: toPath(env.E2E_SHOTS_DIR, DEFAULTS.shotsDir),
    apiBase: (env.E2E_API_BASE?.trim() || DEFAULTS.apiBase).replace(/\/+$/, ''),
    /**
     * 观测项开关（逗号分隔，缺省 = 全开）。BF-009 定责时要把某几项注入单独关掉再量一次，
     * 见 AGENTS.md「登录前置先验会话」后面的观测项对照说明。
     */
    observeFacets: env.E2E_OBSERVE?.trim()
      ? env.E2E_OBSERVE.split(',')
          .map((name) => name.trim())
          .filter(Boolean)
      : null,
    elementTimeoutMs: toNumber(env.E2E_ELEMENT_TIMEOUT_MS, DEFAULTS.elementTimeoutMs),
    requestTimeoutMs: toNumber(env.E2E_REQUEST_TIMEOUT_MS, DEFAULTS.requestTimeoutMs),
    pollIntervalMs: DEFAULTS.pollIntervalMs,
    callTimeoutMs: toNumber(env.E2E_CALL_TIMEOUT_MS, DEFAULTS.callTimeoutMs),
    openSettleMs: toNumber(env.E2E_OPEN_SETTLE_MS, DEFAULTS.openSettleMs),
    /** 默认只保留失败截图；E2E_SHOTS_ALL=1 时成功场景也留图。 */
    keepAllShots: env.E2E_SHOTS_ALL === '1',
    fixtures: toFixtures()
  }
}

export function loadAutomator() {
  try {
    return createRequire(import.meta.url)('miniprogram-automator')
  } catch (error) {
    throw new Error(
      `无法加载 miniprogram-automator，请先执行 pnpm install：${error instanceof Error ? error.message : String(error)}`
    )
  }
}

function reportCheck(ok, name, detail) {
  console.log(`[自检] ${ok ? 'OK' : 'FAIL'}｜${name}：${detail}`)
  return ok
}

function reportWarn(name, detail) {
  console.log(`[自检] WARN｜${name}：${detail}`)
}

function checkExists(path, name, kind) {
  const ok = existsSync(path)
  return reportCheck(ok, name, ok ? `${kind}存在：${path}` : `${kind}不存在：${path}`)
}

function checkRedis(redisContainer) {
  try {
    const result = execFileSync('docker', ['exec', redisContainer, 'redis-cli', 'PING'], {
      encoding: 'utf8',
      timeout: DEFAULTS.redisTimeoutMs
    }).trim()
    return reportCheck(
      result === 'PONG',
      'Redis 连通性',
      result === 'PONG'
        ? `容器 ${redisContainer} 返回 PONG（登录验证码注入依赖它）`
        : `容器 ${redisContainer} 返回：${result || '空响应'}`
    )
  } catch (error) {
    return reportCheck(
      false,
      'Redis 连通性',
      `docker exec ${redisContainer} redis-cli PING 失败：${error instanceof Error ? error.message : String(error)}`
    )
  }
}

async function checkApiDocs() {
  try {
    const response = await fetch(DEFAULTS.apiDocsUrl, {
      signal: AbortSignal.timeout(DEFAULTS.apiTimeoutMs)
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return reportCheck(
      true,
      'dev 后端 OpenAPI',
      `${DEFAULTS.apiDocsUrl} 返回 HTTP ${response.status}`
    )
  } catch (error) {
    return reportCheck(
      false,
      'dev 后端 OpenAPI',
      `${DEFAULTS.apiDocsUrl} 不可达：${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export async function runSelfCheck(config) {
  console.log('[自检] 开始检查 E2E 运行环境（不会启动微信开发者工具）')
  if (config.studentMobile) {
    console.log('[自检] OK｜测试账号：STUDENT_MOBILE 已设置（手机号不写入仓库）')
  } else {
    reportWarn('测试账号', '未设置 STUDENT_MOBILE，完整回归需要登录；只做 --check 可忽略')
  }
  const results = [
    checkExists(config.devtoolsCli, '微信开发者工具 CLI', '文件'),
    checkExists(config.weappDist, 'weapp dev 构建产物', '目录'),
    checkRedis(config.redisContainer),
    await checkApiDocs()
  ]
  try {
    loadAutomator()
    results.push(reportCheck(true, 'miniprogram-automator', '已安装'))
  } catch (error) {
    results.push(reportCheck(false, 'miniprogram-automator', error.message))
  }
  results.push(
    reportCheck(
      true,
      '微信开发者工具服务端口',
      '无法远程探测；连接失败时请在「设置 → 安全设置 → 服务端口」确认已开启'
    )
  )

  const allOk = results.every(Boolean)
  console.log(`[自检] 结果：${allOk ? '全部通过' : '存在失败项，请按上面的中文诊断处理'}`)
  return allOk
}

export function requireRunConfig(config) {
  if (!config.studentMobile) {
    throw new Error('缺少必填环境变量 STUDENT_MOBILE，请使用 STUDENT_MOBILE=手机号 pnpm e2e')
  }
  if (!existsSync(config.devtoolsCli)) {
    throw new Error(`微信开发者工具 CLI 不存在：${config.devtoolsCli}`)
  }
  if (!existsSync(config.weappDist)) {
    throw new Error(`WEAPP_DIST 不存在，无法加载 dev 构建产物：${config.weappDist}`)
  }
}
