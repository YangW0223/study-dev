/**
 * B2 收尾实测（第二步）：窗口**已在最小化状态**（上一张 pre.png 已核对：屏上没有开发者工具窗口），
 * 现在发起真的 `automator.launch`，每 1.5s 抓一张全屏图，看它会不会把窗口弹回屏上。
 *
 * 两条客观信号并行记：
 *   ① 截图 PNG 字节数 —— 实测「屏上有 IDE 窗口 ≈ 11.4MB」「桌面干净 ≈ 20.8MB」，
 *      所以字节数本身就是一条可机读的"窗口在不在屏上"曲线，不靠事后 eyeball；
 *   ② 关键帧留图，最后人工看图确认（曲线只能说明"画面变了"，说明不了"变成什么"）。
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const ROOT = '/Users/yang/Desktop/Projects/emab/weapp'
const { readConfig, loadAutomator, DEFAULTS } = await import(pathToFileURL(`${ROOT}/scripts/e2e/env.mjs`))
const config = readConfig()
const OUT = '/tmp/b2/m'
mkdirSync(OUT, { recursive: true })
const LOG = '/tmp/b2/measure.log'
appendFileSync(LOG, `\n===== 开跑 ${new Date().toISOString()} =====\n`)
const t0 = Date.now()
const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const race = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} 超时 ${ms}ms`)), ms)
      timer.unref()
    }),
  ])
const say = (line) => appendFileSync(LOG, `[+${((Date.now() - t0) / 1000).toFixed(1)}s] ${line}\n`)
const shot = (label) => {
  const file = `${OUT}/${label}.png`
  execFileSync('screencapture', ['-x', file], { timeout: 8000 })
  return `${file} ${statSync(file).size}B`
}

say(`起点：${shot('M-pre')}（pre.png 已核对窗口是最小化状态）`)

let mp = null
let error = null
let resolved = false
const startedAt = Date.now()
const promise = race(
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
  })
  .catch((e) => {
    error = e?.message ?? String(e)
  })
  .finally(() => {
    resolved = true
  })

let i = 0
while (!resolved && Date.now() - startedAt < 90000) {
  say(`采样 ${i}（launch 起后 ${((Date.now() - startedAt) / 1000).toFixed(1)}s）：${shot(`S-${String(i).padStart(2, '0')}`)}`)
  i += 1
  await sleep(1500)
}
say(`launch 结束：${error ? `失败 ${error}` : '已连上'}｜用时 ${((Date.now() - startedAt) / 1000).toFixed(1)}s`)
for (let k = 0; k < 6; k += 1) {
  say(`连上后 +${(k * 1.5).toFixed(1)}s：${shot(`P-${String(k).padStart(2, '0')}`)}`)
  await sleep(1500)
}

if (mp) {
  mp.disconnect()
  say('已 disconnect')
}
try {
  execFileSync(config.devtoolsCli, ['close', '--project', config.weappDist], { encoding: 'utf8', timeout: 30000 })
  say('已 CLI 关窗')
} catch (e) {
  say(`CLI 关窗失败：${e?.message ?? e}`)
}
await sleep(2000)
say(`收尾：${shot('M-final')}`)
say('测量结束')
