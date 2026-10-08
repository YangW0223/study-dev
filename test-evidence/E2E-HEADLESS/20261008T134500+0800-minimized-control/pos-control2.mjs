/**
 * 正对照 v2：连到已经活着的 9420 端点（不 launch、不抢焦点），
 * 量"可见"基线 → 等 75 秒给人最小化 → 量"最小化"两组，前后各抓见证截图。
 * 所有输出直接写文件并逐行 flush，不用管道。
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire('/Users/yang/Desktop/Projects/emab/weapp/noop.js')
const automator = require('miniprogram-automator')
const OUT = '/tmp/pc'
mkdirSync(OUT, { recursive: true })
const LOG = `${OUT}/pc.log`
const say = (line) => {
  const text = `[${new Date().toTimeString().slice(0, 8)}] ${line}`
  appendFileSync(LOG, `${text}\n`)
}
const race = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} 超时 ${ms}ms`)), ms))
  ])

say('=== 正对照 v2 开始 ===')
let mp = null
for (let attempt = 1; attempt <= 5 && !mp; attempt += 1) {
  try {
    const candidate = await race(automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' }), 8000, 'connect')
    await race(candidate.evaluate(() => 1), 10000, 'evaluate 探活')
    mp = candidate
    say(`连上 9420（第 ${attempt} 次尝试），窗口焦点未动`)
  } catch (error) {
    say(`第 ${attempt} 次连接失败：${error.message}`)
    await new Promise((r) => setTimeout(r, 3000))
  }
}
if (!mp) {
  say('连不上 9420，正对照中止')
  process.exit(1)
}

const measure = async (label) => {
  const raw = await race(
    mp.evaluate((spec) => {
      const run = (intervalMs, count) =>
        new Promise((done) => {
          const deltas = []
          let last = Date.now()
          let left = count
          const step = () => {
            const now = Date.now()
            deltas.push(now - last)
            last = now
            left -= 1
            if (left <= 0) {
              done(deltas)
              return
            }
            setTimeout(step, intervalMs)
          }
          setTimeout(step, intervalMs)
        })
      return run(spec.quickMs, spec.quickTicks).then((quick) =>
        run(spec.slowMs, spec.slowTicks).then((slow) => JSON.stringify({ quick, slow }))
      )
    }, { quickMs: 10, quickTicks: 30, slowMs: 100, slowTicks: 5 }),
    60000,
    `${label} 定时器探针`
  )
  const t = JSON.parse(raw)
  const stat = (arr) => {
    const s = [...arr].sort((a, b) => a - b)
    const at = (p) => s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]
    return `中位 ${at(0.5)}／p95 ${at(0.95)}／最大 ${s[s.length - 1]}`
  }
  say(`[${label}] 快组 10ms×30：${stat(t.quick)}｜慢组 100ms×5：${stat(t.slow)}`)
  say(`[${label}] 快组原始序列：${t.quick.join(',')}`)
}

const shot = (name) => {
  try {
    execFileSync('screencapture', ['-x', `${OUT}/${name}.png`], { stdio: 'ignore', timeout: 15000 })
    say(`见证截图 ${name}.png`)
  } catch (error) {
    say(`见证截图 ${name} 失败：${error.message}`)
  }
}

shot('01-visible')
await measure('可见')
say('>>> 请现在把开发者工具项目窗口最小化（或 ⌘H），保持 75 秒不要动')
for (let i = 1; i <= 15; i += 1) {
  await new Promise((r) => setTimeout(r, 5000))
  say(`  已等 ${i * 5}s / 75s`)
}
shot('02-minimized')
await measure('最小化')
await measure('最小化·第二次')
shot('03-minimized-after')
say('>>> 量完了，可以恢复窗口')
mp.disconnect()
say('=== 正对照 v2 结束 ===')
process.exit(0)
