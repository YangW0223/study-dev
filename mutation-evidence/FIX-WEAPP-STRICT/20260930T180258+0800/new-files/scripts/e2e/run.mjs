/**
 * 微信开发者工具 E2E 入口。
 *
 * 用法：
 *   pnpm e2e -- --check            只自检环境，不启动 IDE
 *   pnpm e2e -- --list             列出场景
 *   STUDENT_MOBILE=xxx pnpm e2e                      跑全部
 *   STUDENT_MOBILE=xxx pnpm e2e -- --only=03,05      跑指定场景
 *
 * 场景按 phase 分组执行：guest 场景必须在登录之前跑完，因为 zustand 会话在模块
 * 初始化时就从 storage 水合了，登录后清 storage 不会回退内存登录态。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs, resolveProbePath, selectScenarios } from './args.mjs'
import {
  prepareIsolatedScenario,
  replaceIsolatedSession,
  releaseAutomationConnection,
  launchWithinDeadline,
  terminateFailedRun
} from './isolation.mjs'
import { buildFailureArtifact, writeFailureArtifact } from './artifacts.mjs'
import {
  formatCalibrationLine,
  gapsFromCalibration,
  runCalibration,
  writeCalibrationRecord
} from './calibrate.mjs'
import {
  E2eAssertionError,
  E2eContext,
  E2eDataError,
  E2eNavigationStuck,
  NAV_DEGRADE_FAMILY,
  sleep,
  withTimeout
} from './context.mjs'
import {
  DEFAULTS,
  PROJECT_ROOT,
  loadAutomator,
  readConfig,
  requireRunConfig,
  runSelfCheck
} from './env.mjs'
import { mergeGateVerdict, mergeRecoveredResult, summarizeRun } from './report.mjs'
import { Observer } from './observe.mjs'
import { ensureLoggedIn, logoutIfLoggedIn } from './login.mjs'
import { PHASE_ORDER, SCENARIOS } from './scenarios/index.mjs'

const ICONS = Object.freeze({ pass: '✓', fail: '✗', data: '◌' })

/**
 * 一轮里最多恢复几次会话：环境真坏了时，不能让整轮变成无限重开重跑。
 * 上限按「每个中毒场景一次 + 前置一次」留余量，超了就照常报红，不藏着。
 */
const MAX_REVIVES = 5

/**
 * 断开 IDE 连接。模拟器已经死了的时候 `mp.close()` 会永不返回，
 * 而它通常在 finally 里 —— 不套超时就会把一条明确的报错变成整轮静默挂住。
 */
async function closeQuietly(mp) {
  await releaseAutomationConnection(mp, {
    close: () => withTimeout(mp.close(), DEFAULTS.closeTimeoutMs, '关闭 IDE 连接'),
    reportError: (error) => console.error(`[E2E] 关闭连接失败（忽略）：${error.message}`)
  })
}

/** 关掉项目窗口，让下一次 launch 重新起一个模拟器实例。 */
function closeProjectWindow(config, { required = false } = {}) {
  try {
    execFileSync(config.devtoolsCli, ['close', '--project', config.weappDist], {
      stdio: 'ignore',
      timeout: DEFAULTS.callTimeoutMs
    })
  } catch (error) {
    if (required)
      throw new E2eAssertionError(`场景隔离关闭 IDE 窗口失败：${error.message}`, '前置失败')
    console.error(`[E2E] cli close 失败（忽略）：${error.message}`)
  }
}

/**
 * 连上不等于能用：IDE 偶尔把项目窗口开成「没有模拟器」的死状态（实测控制台报
 * `simulator not found`），此时第一个 evaluate 会永不返回。所以连上后先做一次
 * 廉价调用探活，不通就关掉项目窗口重开一次。
 */
async function launchConnected(automator, config, log) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const mp = await launchWithinDeadline(
      automator,
      {
        cliPath: config.devtoolsCli,
        projectPath: config.weappDist,
        timeout: DEFAULTS.automatorTimeoutMs
      },
      DEFAULTS.automatorTimeoutMs
    )
    log('微信开发者工具已连接')
    try {
      await withTimeout(
        mp.evaluate(() => 1),
        DEFAULTS.probeTimeoutMs,
        '自动化通道探活'
      )
      return mp
    } catch (error) {
      log(`探活失败：${error.message}`)
      await closeQuietly(mp)
      if (attempt < 2) {
        log('关闭项目窗口后重开一次')
        closeProjectWindow(config)
        await sleep(DEFAULTS.launchSettleMs)
      }
    }
  }
  throw new Error('微信开发者工具的自动化通道起不来（模拟器窗口可能是死状态），请重开项目后重试')
}

function elapsed(startedAt) {
  return `${((Date.now() - startedAt) / 1000).toFixed(1)}s`
}

async function diagnose(ctx) {
  const lines = []
  try {
    lines.push(`当前页面 ${(await ctx.currentPath()) || '未知'}`)
    // 诊断本身也是跨进程调用：不套超时的话，连接卡死时"打印失败原因"这一步会先把整轮挂住
    const stack = await withTimeout(ctx.mp.pageStack(), DEFAULTS.callTimeoutMs, '读取页面栈')
    lines.push(`页面栈 ${stack.map((page) => page.path).join(' > ') || '空'}`)
  } catch (error) {
    lines.push(`读取页面栈失败：${error.message}`)
  }
  try {
    lines.push(...(await ctx.observer.diagnose()))
  } catch (error) {
    lines.push(`读取行为记录失败：${error.message}`)
  }
  return lines
}

/**
 * 一个 IDE 会话：连接 + 观测 + 登录前置。
 *
 * BF-009 那类「页面栈钉死」是**会话级**的：中毒之后的每一个场景都会红在开局，所以
 * 恢复单位只能是整个会话（关项目窗口 → 重新 launch → 重装观测 → 重新走登录），
 * 不是单个场景。`contextFor` 每次现取 `session.mp`，重开之后旧连接自然作废。
 */
async function createSession(automator, config, log, shared) {
  const session = {
    mp: null,
    contextFor(scenario) {
      const observer = new Observer(session.mp, {
        timeoutMs: config.callTimeoutMs,
        scope: config.observeFacets
      })
      return new E2eContext({ mp: session.mp, config, observer, scenario, shared })
    },
    /** 登录/退出属于前置步骤，失败时也要给出和场景一样的诊断，否则只剩一条堆栈。 */
    async bootstrap(scenario, action, describe) {
      const ctx = session.contextFor(scenario)
      await ctx.init()
      try {
        await action(ctx)
      } catch (error) {
        console.log(`[E2E] ✗ 前置步骤 ${describe} 失败：${error.message}`)
        for (const line of await diagnose(ctx)) console.log(`      · ${line}`)
        throw error
      }
      return ctx
    },
    async connect() {
      session.mp = await launchConnected(automator, config, log)
      await session.contextFor({ id: 'bootstrap', name: '初始化' }).init()
      log(
        `已在小程序上下文内安装观测项：${(config.observeFacets || ['modal', 'dialog', 'nav', 'request', 'chunk', 'error']).join('、')}`
      )
    },
    async disconnect() {
      if (!session.mp) return
      const dead = session.mp
      session.mp = null
      await closeQuietly(dead)
    },
    async fresh() {
      log('场景隔离：关闭上一场景的 IDE 窗口，重新连接')
      const previous = session.mp
      session.mp = null
      await replaceIsolatedSession(previous, {
        closeWindow: () => closeProjectWindow(config, { required: true }),
        settle: () => sleep(DEFAULTS.launchSettleMs),
        connect: () => session.connect()
      })
    },
    async revive(reason, phase) {
      log(`会话恢复：${reason}`)
      await session.disconnect()
      closeProjectWindow(config)
      await sleep(DEFAULTS.launchSettleMs)
      session.mp = await launchConnected(automator, config, log)
      await session.contextFor({ id: 'bootstrap', name: '初始化' }).init()
      /**
       * 恢复的是**会话**，所以前置状态要按场景所属的 phase 一并还原：guest 场景重跑前
       * 必须还是未登录，给它补一次登录会把 01 的未登录分支测成空。
       */
      if (phase === 'guest') {
        await session.bootstrap({ id: 'bootstrap', name: '初始化' }, logoutIfLoggedIn, '退出登录')
      } else {
        await session.bootstrap(
          { id: 'login', name: '登录' },
          (ctx) => ensureLoggedIn(ctx, config),
          '登录'
        )
      }
      log(`会话已恢复（按 ${phase} 前置重走）`)
    }
  }
  try {
    await session.connect()
  } catch (error) {
    // 连接半途死掉时必须关掉已建立的 automator 会话：WebSocket 挂着进程，
    // 否则报错之后整轮还挂着，得人肉 Ctrl-C（2026-09-29 用 E2E_CALL_TIMEOUT_MS=1
    // 做反向对照时踩到：bootstrap 层先红，报错后进程不退）
    await session.disconnect()
    throw error
  }
  return session
}

async function runScenario({ session, scenario, recovered = false }) {
  const ctx = session.contextFor(scenario)
  await ctx.init({
    allowResponses: scenario.allowResponses ?? [],
    allowParams: scenario.allowParams ?? [],
    modalPolicies: scenario.modalPolicies ?? []
  })
  /** 重开会话是兜底路径，不等于原行为通过：降级记一笔，`--strict` 下会顶成验收失败。 */
  if (recovered) {
    ctx.degrade(
      '开局导航未生效，本场景在重开 IDE 会话后重跑',
      '关项目窗口 → 重新 launch → 重新登录',
      { family: NAV_DEGRADE_FAMILY }
    )
  }

  const startedAt = Date.now()
  console.log(`\n[E2E] ▶ ${scenario.id} ${scenario.name}`)
  /** 严格档下 DATA/空转/降级都要能追溯到具体场景，先各自记一笔再统一退出。 */
  const trace = () => ({
    assertions: ctx.assertions,
    warnings: [...ctx.warnings],
    degradations: [...ctx.degradations],
    degradationFamilyCounts: { ...ctx.degradationFamilyCounts },
    evidenceGaps: [...ctx.evidenceGaps]
  })
  try {
    await scenario.run(ctx)
    // 断言全绿不代表页面干净：应用侧未捕获异常只在 wx.onError 里，不查就会被 PASS 盖掉
    const errors = await ctx.errors()
    if (errors.length > 0) {
      throw new E2eAssertionError(
        `断言全部通过，但期间有 ${errors.length} 条应用侧未捕获异常：${errors
          .slice(-2)
          .map((item) => item.message)
          .join(' ｜ ')}`
      )
    }
    const kept = ctx.pruneShots()
    console.log(
      `[E2E] ✓ ${scenario.id} 通过（${ctx.assertions} 条断言、${elapsed(startedAt)}${
        recovered ? '、恢复会话后重跑' : ''
      }）`
    )
    return { scenario, status: 'pass', shots: kept, ...trace() }
  } catch (error) {
    const isData = error instanceof E2eDataError
    /** 重跑过一次还是钉死，那就是真回归，不再给第二次恢复机会。 */
    const stuck = !recovered && error instanceof E2eNavigationStuck
    const failureShot = isData ? 'FAILED-data' : 'FAILED-assert'
    // shot() 自己不抛了（取不到会打 warn），所以这里不必再包一层
    const keptShot = await ctx.shot(failureShot)
    const kept = ctx.pruneShots(failureShot)

    console.log(
      `[E2E] ${isData ? '◌' : '✗'} ${scenario.id} ${
        isData ? '测试数据不足' : stuck ? '导航未生效（待会话恢复重跑）' : '失败'
      }（${ctx.assertions} 条断言已过、${elapsed(startedAt)}）`
    )
    console.log(`      ${error.message}`)
    const diagnosisLines = await diagnose(ctx)
    for (const line of diagnosisLines) console.log(`      · ${line}`)
    if (keptShot) console.log(`      现场截图：${keptShot}`)
    /**
     * 失败现场落盘：诊断行只活在本次控制台里，BF-009 这类间歇故障重跑未必复现。
     * 把现场（诊断、缺口账目、请求/SSE/弹窗记录）持久化成 JSON，复盘直接对文件、
     * 可跨轮 diff，不依赖复现。落盘本身失败不能盖住真正的红，单独吞掉。
     */
    try {
      const snap = await ctx.observer.read(0)
      const artifactPath = writeFailureArtifact(
        ctx.config.shotsDir,
        buildFailureArtifact({
          scenario,
          status: isData ? 'data' : 'fail',
          message: error.message,
          diagnosis: diagnosisLines,
          assertions: ctx.assertions,
          warnings: ctx.warnings,
          degradations: ctx.degradations,
          degradationFamilyCounts: { ...ctx.degradationFamilyCounts },
          evidenceGaps: ctx.evidenceGaps,
          requests: snap.requests,
          chunks: snap.chunks,
          dialogs: snap.dialogs
        })
      )
      console.log(`      现场已落盘：${artifactPath}`)
    } catch (dumpError) {
      console.log(`      现场落盘失败（忽略）：${dumpError.message}`)
    }
    return {
      scenario,
      status: isData ? 'data' : 'fail',
      message: error.message,
      shots: kept,
      stuck,
      ...trace()
    }
  }
}

async function main() {
  const { check, list, only, strict, gate, isolate, probe } = parseArgs(process.argv.slice(2))
  const config = readConfig()

  if (check) {
    const passed = await runSelfCheck(config)
    if (!passed) process.exitCode = 1
    return
  }

  if (list) {
    for (const scenario of SCENARIOS) {
      console.log(`${scenario.id.padEnd(22)} ${scenario.phase.padEnd(6)} ${scenario.name}`)
    }
    return
  }

  requireRunConfig(config)
  mkdirSync(config.shotsDir, { recursive: true })
  console.log(`[E2E] 截图目录：${config.shotsDir}`)

  const automator = loadAutomator()
  const selected = selectScenarios(SCENARIOS, only)
  const log = (message) => console.log(`[E2E] ${message}`)
  /**
   * 挂一个 `scripts/e2e/probes/` 下的一次性归因探针（BF-009 那类）。
   * 挂在所选场景**之后**，所以 `--only=07 --probe=probes/x.mjs` 就是"先中毒、再量一次"；
   * 探针不进 SCENARIOS、不参与常规回归，也不需要为了跑它去改仓库里的文件。
   */
  if (probe) {
    const rel = resolveProbePath(probe)
    const file = resolve(PROJECT_ROOT, 'scripts/e2e', rel)
    if (!existsSync(file)) throw new Error(`--probe 指向的脚本不存在：${file}`)
    const mod = await import(pathToFileURL(file).href)
    if (typeof mod.default?.run !== 'function') {
      throw new Error(`探针 ${rel} 没有导出 { id, name, phase, run(ctx) }`)
    }
    log(`外挂探针场景：${mod.default.id} ${mod.default.name}（不参与常规回归）`)
    selected.push(mod.default)
  }
  console.log(
    `[E2E] 启动微信开发者工具｜CLI=${config.devtoolsCli}｜项目=${config.weappDist}｜场景=${selected.length} 个`
  )
  const shared = {}
  const session = await createSession(automator, config, log, shared)
  const results = []
  let revives = 0
  /** 前置步骤（登录/退出）产生的缺口：不属于任何场景，单独记账并进 --strict。 */
  const runGaps = []
  try {
    /**
     * 校准预检：任何场景开跑之前，先把 harness 依赖的底层契约（导航通道、selectorQuery、
     * dataset/eh 派发、截图通道、观测注入、mock 管道）在这台 IDE 上逐条量一遍。查的是
     * 行为不是版本号 —— 环境漂移（IDE 升级、基础库变化、重装）在这里以「哪条原语失效」
     * 的形式显形，而不是让 23 个场景用各自的红拼谜语。失败项与版本标注一起落在
     * `calibration.json`，AGENTS.md 的「升级演练」以这一步为第一步。
     */
    const calibrateSession = async () => {
      const calibration = await runCalibration(session, config, log)
      console.log(formatCalibrationLine(calibration))
      console.log(`[E2E] 校准记录：${writeCalibrationRecord(config.shotsDir, calibration)}`)
      if (calibration.status === 'failed') {
        console.error(
          '[E2E] ✗ 校准预检未过：断言的根基已不可信，先按上面的失败项修环境/适配，再跑场景'
        )
        throw new E2eAssertionError('校准预检未过', '前置失败')
      }
      if (calibration.degraded.length > 0) {
        console.log('[E2E] ⚠ 校准预检存在降级项（见上），本轮照跑，相关契约的结论打折')
      }
      /**
       * 校准的降级也是缺口：预检发现导航兜底生效这类事实，`--strict` 必须知情 —— 否则
       * 「预检发现契约异常、场景靠兜底跑绿」会伪装成干净通过（与前置步骤缺口进 `runGaps`
       * 是同一条教训）。截图类证据缺口在 `gapsFromCalibration` 里豁免，与 evidenceGaps 同口径。
       */
      runGaps.push(...gapsFromCalibration(calibration))
    }
    await calibrateSession()
    if (isolate) log('执行策略：每个场景使用独立 IDE 会话，场景内降级仍记严格缺口')

    const byPhase = PHASE_ORDER.map((phase) => ({
      phase,
      scenarios: selected.filter((scenario) => scenario.phase === phase)
    })).filter((group) => group.scenarios.length > 0)

    for (const group of byPhase) {
      /**
       * 前置步骤（登录 / 退出登录）也会踩上一步留下的钉死会话 —— 01 逐张试点首页卡片时，
       * 每张运营内容卡都是一次 `navigateTo`，试点没命中就先把自己毒死，接着登录起不来、
       * 整轮中止。所以前置同样按「恢复一次会话再试一次」处理，而不是让整轮陪着红。
       *
       * 前置上下文里的 warn/degrade 与这次恢复都必须进 `runGaps`：它们不在任何场景的
       * 结果里，早前就这样被丢掉过 —— 「前置靠恢复走通了，--strict 却照样通过」。
       */
      const collectGaps = (ctx, describe) => {
        for (const message of ctx?.warnings ?? []) runGaps.push(`${describe}：${message}`)
        for (const message of ctx?.degradations ?? []) runGaps.push(`${describe}：${message}`)
      }
      const bootstrap = async (scenario, action, describe) => {
        try {
          collectGaps(await session.bootstrap(scenario, action, describe), describe)
        } catch (error) {
          const stuck = error instanceof E2eNavigationStuck
          if (!stuck || revives >= MAX_REVIVES) throw error
          revives += 1
          runGaps.push(`${describe}：开局导航未生效，已关窗重开 IDE 会话后重跑一次`)
          await session.revive(`前置步骤 ${describe}：${error.message}`, group.phase)
          collectGaps(await session.bootstrap(scenario, action, describe), describe)
        }
      }
      const enterPhase = async (phase) => {
        if (phase === 'guest') {
          await bootstrap({ id: 'bootstrap', name: '初始化' }, logoutIfLoggedIn, '退出登录')
        } else {
          await bootstrap(
            { id: 'login', name: '登录' },
            (ctx) => ensureLoggedIn(ctx, config),
            '登录'
          )
        }
      }
      if (!isolate) await enterPhase(group.phase)
      for (const scenario of group.scenarios) {
        if (isolate) {
          await prepareIsolatedScenario({
            index: results.length,
            phase: group.phase,
            reset: () => session.fresh(),
            calibrate: calibrateSession,
            bootstrap: enterPhase
          })
        }
        const first = await runScenario({ session, scenario })
        if (!first.stuck) {
          results.push(first)
          continue
        }
        if (revives >= MAX_REVIVES) {
          log(`✗ ${scenario.id} 开局导航未生效，但本轮已恢复 ${revives} 次会话，不再重试`)
          results.push(first)
          continue
        }
        revives += 1
        try {
          await session.revive(`${scenario.id}：${first.message}`, scenario.phase)
        } catch (error) {
          console.log(`[E2E] ✗ 会话恢复失败：${error.message}`)
          results.push(first)
          continue
        }
        results.push(
          mergeRecoveredResult(first, await runScenario({ session, scenario, recovered: true }))
        )
      }
    }
  } finally {
    await session.disconnect()
  }

  // 门禁档沿用严格口径记账（基线豁免发生在判定层，不在账本层），账本永远诚实
  const summary = summarizeRun(results, { strict: strict || gate, extraGaps: runGaps })
  const vacuityByScenario = new Map(summary.vacuity.map((item) => [item.scenario.id, item]))
  console.log('\n[E2E] ===== 结果汇总 =====')
  for (const item of results) {
    const head = `${ICONS[item.status]} ${item.scenario.id.padEnd(22)} ${item.scenario.name.padEnd(18)}`
    if (item.status !== 'pass') {
      console.log(`${head} ${item.message}`)
      continue
    }
    const gaps = [
      ...(item.warnings ?? []).map((message) => `⚠ 空转/未覆盖：${message}`),
      ...(item.degradations ?? []).map((message) => `⚠ 降级执行：${message}`)
    ]
    /** 证据缺口单独一列：断言都过了，只是现场没拿到，不与覆盖缺口混账。 */
    const evidence = (item.evidenceGaps ?? []).map((message) => `⚠ 证据缺口：${message}`)
    console.log(
      `${head} ${item.assertions} 条断言｜截图 ${item.shots} 张${
        gaps.length ? `｜未全覆盖 ${gaps.length} 项` : ''
      }${evidence.length ? `｜证据缺口 ${evidence.length} 处` : ''}`
    )
    for (const line of [...gaps, ...evidence]) console.log(`      · ${line}`)
    /**
     * 断言数异常单列一行：「通过但断言数暴跌」是观测静默失效 / 断言被跳过的签名，
     * 绿跑里最危险的一类，必须比总数更显眼地露出来。
     */
    const vacuity = vacuityByScenario.get(item.scenario.id)
    if (vacuity) {
      console.log(
        `      · ⚠ 断言数异常：仅 ${vacuity.assertions} 条（下限 ${vacuity.floor}）—— ` +
          '疑似断言被静默跳过或查询原语空转，见 report.mjs 的下限表'
      )
    }
  }
  /** 前置步骤的缺口单列：它们不属于任何场景，早先会被直接丢掉，--strict 也就拦不到。 */
  for (const note of summary.extraGaps) console.log(`      · ⚠ 前置步骤缺口：${note}`)
  console.log(
    `[E2E] 合计 ${results.length}：通过 ${summary.passed}｜失败 ${summary.failed.length}｜数据不足 ${summary.insufficient.length}｜有缺口 ${summary.gapCount} 个场景${
      summary.extraGaps.length ? `+ 前置 ${summary.extraGaps.length} 项` : ''
    }｜断言 ${summary.assertions} 条（各场景之和，不含登录前置）${
      summary.evidenceCount
        ? `｜证据缺口 ${summary.evidenceCount} 处（${summary.evidenceScenarios} 个场景，不拦严格档）`
        : ''
    }${summary.vacuity.length ? `｜断言数异常 ${summary.vacuity.length} 个场景` : ''}${
      revives ? `｜会话恢复 ${revives} 次` : ''
    }`
  )
  if (summary.insufficient.length > 0) {
    console.log('[E2E] ⚠ 数据不足的场景不算前端回归，但覆盖缺口仍在，需补 dev 数据后重跑')
  }
  if (strict && summary.gapTotal > 0) {
    console.log(
      `[E2E] ✗ 严格验收（--strict）未过：${summary.gapCount} 个场景存在数据不足 / 空转 / 降级执行 / 断言数异常` +
        (summary.extraGaps.length ? `，另有前置缺口 ${summary.extraGaps.length} 项` : '')
    )
  }
  console.log('[E2E] 通过仅代表开发者工具模拟环境通过，不替代真机回归')
  if (gate) {
    // 门禁判定在账本之后：基线内缺口照样打印（保持 §4 的可见压力），只是不拦 push
    const verdict = mergeGateVerdict(summary)
    console.log(
      `[E2E] BF-009/007 导航退化族：${verdict.familyTotal} 条降级记录 / 每轮容差 ${verdict.familyLimit} 条（按记录计数，跨场景合计）`
    )
    for (const line of verdict.newGaps) console.log(`[E2E] ✗ 合并门禁新增缺口：${line}`)
    if (verdict.ok) {
      console.log('[E2E] ✓ 合并门禁通过：失败 0、断言数异常 0、缺口均在已知基线或族容差内')
    } else {
      console.log(
        `[E2E] ✗ 合并门禁未过：${verdict.newGaps.length} 项新增缺口或超容差；先排查并登记 §4，BF-009/007 轮换场景无需扩基线`
      )
    }
    process.exitCode = verdict.ok ? 0 : 1
    return
  }
  process.exitCode = summary.exitCode
}

main().catch((error) => {
  console.error(`[E2E] 执行失败：${error.message}`)
  if (error.stack) console.error(error.stack.split('\n').slice(1, 4).join('\n'))
  process.exitCode = 1
  terminateFailedRun()
})
