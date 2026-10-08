/**
 * BF-041 修法「kill 分支」的机制级真进程对照（一次性外挂，不进仓库）。
 *
 * 为什么不是拿 IDE 做现场对照：真 SDK `automator.launch` 之后本进程**一个后代都没有**
 * （`cli auto` 那条 CLI 交接完就自己退了，见 probe-launch-noreap.log），链常驻只在 IDE 半死时出现、
 * 按需复现不了。所以这里用真 OS 进程把三件事钉死：
 *   ① `pgrep -P` 真的看得见我们 spawn 的进程（含孙进程）；
 *   ② SIGTERM 无效的那个会被升级到 SIGKILL 并记进 forced；
 *   ③ **不是我们后代的进程一个都不动**（脚本先在 shell 里起一个"另一会话"的诱饵 sleep，node 不认它爹）。
 * 跑完再看 node 能不能自然排空（回收之后句柄没了就该退）。
 */
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const ROOT = '/Users/yang/Desktop/Projects/emab/weapp'
const { reapAutomationChildren } = await import(pathToFileURL(`${ROOT}/scripts/e2e/isolation.mjs`))

const OUT = '/tmp/mut/reaper-probe'
mkdirSync(OUT, { recursive: true })
const LOG = `${OUT}/probe-mechanism2.log`
const t0 = Date.now()
const say = (line) => {
  appendFileSync(LOG, `[+${((Date.now() - t0) / 1000).toFixed(1)}s] ${line}\n`)
  console.log(line)
}
const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const alive = (pid) => {
  try {
    execFileSync('ps', ['-p', String(pid)], { encoding: 'utf8' })
    return true
  } catch {
    return false
  }
}
const childPids = (parent) => {
  try {
    return execFileSync('pgrep', ['-P', String(parent)], { encoding: 'utf8' })
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map(Number)
  } catch (error) {
    if (error?.status === 1) return []
    throw error
  }
}
const treeOf = (pid, depth = 0, acc = []) => {
  for (const child of childPids(pid)) {
    let name = '?'
    try {
      name = execFileSync('ps', ['-o', 'comm=', '-p', String(child)], { encoding: 'utf8' }).trim()
    } catch {
      name = '(已退出)'
    }
    acc.push(`${'  '.repeat(depth)}${child} ${name}`)
    treeOf(child, depth + 1, acc)
  }
  return acc
}

const decoy = Number(readFileSync(`${OUT}/decoy.pid`, 'utf8').trim())
say(`诱饵（不是本进程后代，ppid≠我们）pid=${decoy} 活着=${alive(decoy)}`)

/** ① 会吞 SIGTERM 的：TERM 无效，必须升级到 KILL。② 普通 sleep：TERM 就走。③ 后者再 spawn 一个孙进程。 */
const stubborn = spawn('/bin/bash', ['-c', 'trap "" TERM; sleep 300'], { stdio: 'pipe' })
const compliant = spawn('/bin/bash', ['-c', 'sleep 300 & wait'], { stdio: 'pipe' })
say(`已 spawn 真子进程：stubborn=${stubborn.pid}（吞 TERM）、compliant=${compliant.pid}（TERM 即退）`)
await sleep(1500)
say(`回收前本进程后代树：\n${treeOf(process.pid).join('\n') || '  （无 —— pgrep 没看见，机制不成立）'}`)
const before = treeOf(process.pid).flatMap((line) => [Number(line.trim().split(' ')[0])]).filter(Number.isFinite)
say(`回收前后代 pid 清单：${JSON.stringify(before)}｜诱饵在清单里吗：${before.includes(decoy)}`)

const start = Date.now()
const outcome = await reapAutomationChildren({
  pid: process.pid,
  listChildren: childPids,
  kill: (target, signal) => process.kill(target, signal),
  sleep,
})
say(`reap 用时 ${Date.now() - start}ms ⇒ ${JSON.stringify(outcome)}`)
await sleep(500)
say(`回收后本进程后代树：\n${treeOf(process.pid).join('\n') || '  （无）'}`)
say(
  `存活核对：stubborn=${alive(stubborn.pid)}（期望 false）、compliant=${alive(compliant.pid)}（期望 false）、` +
    `诱饵=${alive(decoy)}（期望 true —— 不是我们后代就不该动）`
)
/** 诱饵若还活着，由脚本自己收尾（它是我起的，不留给系统）。 */
try {
  process.kill(decoy, 'SIGKILL')
  say(`已清理我自己起的诱饵 ${decoy}`)
} catch (error) {
  say(`诱饵清理失败（不影响判据）：${error?.message ?? error}`)
}

const markedAt = Date.now()
process.on('exit', (code) =>
  appendFileSync(LOG, `exit 事件 code=${code}，距回收判定 ${Date.now() - markedAt}ms\n`)
)
const watchdog = setTimeout(() => {
  say('30s 到点仍未自然退出 ⇒ 回收之后事件循环还被别的句柄钉住')
  process.exit(9)
}, 30000)
watchdog.unref()
say('开始等自然退出（看门狗 30s，unref）')
