/**
 * B2 收尾实测（一次性外挂，不进仓库）：一个**已经最小化**的项目窗口，被 `automator.launch`
 * 触发时会不会回到前台 / 取消最小化？
 *
 * 为什么能量：这台机器上 osascript 没有辅助访问权限（`AXMinimized` 读不到），
 * 所以用两条能拿到的信号交叉：
 *   ① 前台应用名（osascript 取 `frontmost` 的进程名，这条不需要辅助访问，实测可用）
 *   ② `screencapture -x` 全屏图时间线（窗口在不在屏上由图判，不靠记忆）
 * 阶段 A 留 75s 给人手动最小化（每 5s 一张），阶段 B 起真 launch（每 2s 一张直到 resolve 后再 8s）。
 * 结束时只 disconnect + CLI 关窗，和 harness 的关闭顺序一致。
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const ROOT = '/Users/yang/Desktop/Projects/emab/weapp'
const { readConfig, loadAutomator, DEFAULTS } = await import(pathToFileURL(`${ROOT}/scripts/e2e/env.mjs`))
const config = readConfig()

const OUT = '/tmp/b2'
mkdirSync(OUT, { recursive: true })
const LOG = `${OUT}/timeline.log`
appendFileSync(LOG, `\n===== 开跑 ${new Date().toISOString()} =====\n`)
const t0 = Date.now()
const at = () => ((Date.now() - t0) / 1000).toFixed(1)
const say = (line) => appendFileSync(LOG, `[+${at()}s] ${line}\n`)
const race = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} 超时 ${ms}ms`)), ms)
      timer.unref()
    }),
  ])
const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const frontmost = () => {
  try {
    return execFileSync('osascript', ['-e', 'tell application "System Events" to get name of first process whose frontmost is true'], { encoding: 'utf8', timeout: 3000 }).trim()
  } catch (error) {
    return `取失败:${error?.message ?? error}`
  }
}
const shot = (label) => {
  const file = `${OUT}/${label}.png`
  try {
    execFileSync('screencapture', ['-x', file], { timeout: 8000 })
    return file
  } catch (error) {
    say(`截图失败 ${label}：${error?.message ?? error}`)
    return null
  }
}

say(`项目 ${config.weappDist}｜cli ${config.devtoolsCli}`)

/** 阶段 A0：上一轮收尾把窗口关了，先 launch 一次把项目窗口开出来，再 disconnect 留着它。 */
say('阶段 A0：先开一次窗口（launch 后 disconnect，不关窗）')
try {
  const warm = await race(
    loadAutomator().launch({
      cliPath: config.devtoolsCli,
      projectPath: config.weappDist,
      timeout: DEFAULTS.automatorTimeoutMs
    }),
    200000,
    'launch#0'
  )
  shot('A0-open')
  say(`A0 launch#0 已连上｜前台=${frontmost()}｜窗口已打开`)
  warm.disconnect()
  say('A0 已 disconnect（窗口留着，等最小化）')
} catch (error) {
  say(`A0 开窗失败：${error?.message ?? error} —— 若窗口本来就在，仍可继续`)
}
await sleep(3000)
say(`A0 结束｜前台=${frontmost()}｜${shot('A0-after') ?? '无图'}`)

say('阶段 A：请在 75 秒内把微信开发者工具的项目窗口最小化（每 5s 抓一张 + 前台应用名）')
for (let i = 0; i < 15; i += 1) {
  const file = shot(`A-${String(i).padStart(2, '0')}`)
  say(`A 采样 ${i}｜前台=${frontmost()}｜${file ?? '无图'}`)
  await sleep(5000)
}
say('阶段 A 结束，最后一次状态：' + JSON.stringify({ front: frontmost() }))

say('阶段 B：调用 automator.launch（真 SDK，和 harness 同一条路径）')
let mp = null
let resolved = false
let resolveError = null
let launchMs = 0
const startedAt = Date.now()
const launchPromise = race(
  loadAutomator().launch({
    cliPath: config.devtoolsCli,
    projectPath: config.weappDist,
    timeout: DEFAULTS.automatorTimeoutMs
  }),
  200000,
  'launch'
)
  .then((value) => {
    mp = value
    resolved = true
  })
  .catch((error) => {
    resolveError = error?.message ?? String(error)
    resolved = true
  })

let n = 0
while (!resolved && Date.now() - startedAt < 90000) {
  launchMs = Date.now() - startedAt
  const file = shot(`B-${String(n).padStart(2, '0')}`)
  say(`B 采样 ${n}（launch 起后 ${(launchMs / 1000).toFixed(1)}s）｜前台=${frontmost()}｜${file ?? '无图'}`)
  n += 1
  await sleep(2000)
}
launchMs = Date.now() - startedAt
say(`launch 结果：${resolveError ? `失败 ${resolveError}` : '已连上'}｜用时 ${(launchMs / 1000).toFixed(1)}s`)
for (let i = 0; i < 4; i += 1) {
  const file = shot(`C-${String(i).padStart(2, '0')}`)
  say(`C 采样 ${i}（连上后 ${i * 2}s）｜前台=${frontmost()}｜${file ?? '无图'}`)
  await sleep(2000)
}

if (mp) {
  mp.disconnect()
  say('已 disconnect')
}
try {
  execFileSync(config.devtoolsCli, ['close', '--project', config.weappDist], { encoding: 'utf8', timeout: 30000 })
  say('已 CLI 关窗')
} catch (error) {
  say(`CLI 关窗失败：${error?.message ?? error}`)
}
await sleep(2000)
say(`收尾状态｜前台=${frontmost()}｜${shot('Z-final') ?? '无图'}`)
say('测量结束（判读要看着 A/C 两组图说：最小化发生在哪一张、launch 之后窗口有没有回到屏上）')
