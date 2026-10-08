import { withTimeout } from './context.mjs'

/**
 * 场景隔离的正常前置。第一场景使用已校准的连接；后续场景重建连接并重新校准。
 * 不重跑场景、不改判定、不丢弃之前的缺口；异常恢复仍由 runner 原有路径记降级。
 */
export async function prepareIsolatedScenario({ index, phase, reset, calibrate, bootstrap }) {
  if (index > 0) {
    await reset()
    await calibrate()
  }
  await bootstrap(phase)
}

/** 所有关闭路径先断本地传输，再只用 CLI 关闭窗口；不启动 SDK 的异步 App.exit/Tool.close。 */
export async function releaseAutomationConnection(mp, { close }) {
  mp?.disconnect()
  await close()
}

/**
 * 整轮收尾。批量实验（多轮共用同一个 IDE 项目窗口）需要 `keepWindow` 只断本地传输不关窗：
 * 关窗再重开是 `automator.launch` 卡死的主要来源，一次进程跑多个样本时窗口是复用资源。
 * 断连之外的关窗决定集中在这里，别散到调用方去。
 */
export async function finishAutomationSession(mp, { close, keepWindow = false, onKept = () => {} }) {
  mp?.disconnect()
  if (keepWindow) {
    onKept()
    return 'kept'
  }
  await close()
  return 'closed'
}

/** 新窗口只能在旧窗口关闭完成之后启动；关闭失败停止推进。 */
export async function replaceIsolatedSession(mp, { closeWindow, settle, connect }) {
  await releaseAutomationConnection(mp, { close: closeWindow })
  await settle()
  await connect()
}

/**
 * 探活失败最多重连一次；每个失败连接都先完成关闭，原失败交给日志记录。
 *
 * **launch 本身超时也走同一条重试**（2026-10-01 22:17 实测：`automator.launch` 180 秒不返回，
 * 整轮零场景直接退出码 1，同一份配置不重启 IDE 重试即连上）。这条路拿不到连接句柄，
 * 只能按项目路径用 CLI 关窗（`closeStaleWindow`），否则迟到的那个窗口会和重试的新窗口重叠。
 */
export async function connectProbedSession({
  launch,
  probe,
  close,
  closeStaleWindow = async () => {},
  settle,
  onProbeFailure = () => {},
  onLaunchFailure = () => {}
}) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let mp = null
    try {
      mp = await launch()
      await probe(mp)
      return mp
    } catch (error) {
      if (mp) {
        onProbeFailure(error, attempt)
        await close(mp)
      } else {
        onLaunchFailure(error, attempt)
        await closeStaleWindow(error, attempt)
      }
      if (attempt < 2) await settle()
    }
  }
  throw new Error('微信开发者工具的自动化通道起不来（模拟器窗口可能是死状态），请重开项目后重试')
}

/** SDK 的版本检查也可能不返回；给整个 launch 加上限，而不只限制它的连接轮询。 */
export function launchWithinDeadline(automator, options, timeoutMs) {
  return withTimeout(automator.launch(options), timeoutMs, '启动开发者工具自动化连接')
}

/** launch 内部未返回的连接无法取得句柄；失败日志输出后兜底退出，避免 CI 一直等。 */
export function terminateFailedRun() {
  setTimeout(() => process.exit(1), 1000).unref()
}

/**
 * 回收 `automator.launch` 在 spawn 时留下的 `cli auto` 子进程链（BF-041）。
 *
 * 为什么非得我们自己动手：SDK 里那个 `spawn()` 的结果是**局部变量**，句柄不外露，
 * 我们既拿不到也关不掉。于是两边互等成死锁 —— node 退出要等事件循环排空（子进程句柄
 * 还在），子进程退出要等父进程关掉 stdio。实测两次：一轮 `--strict` 未过，10:58 打完
 * 汇总就再没退出，挂到 1h56m 时 CPU 只有 3.42s、且**已经没有任何 TCP 端点**（连接早断了），
 * 唯一活着的就是这条子进程链；kill 掉桥进程后 node 在数秒到数十秒内自行退出并补写 `EXIT=1`。
 *
 * 只按**本进程 pid 树**取后代、按 pid 发信号。**绝不按进程名全局搜**：同一台机器上别的
 * 会话（或别的窗口）的 `cli auto` 与我们同名，按名字杀就是拿别人的现场换自己的干净退出。
 */
export async function reapAutomationChildren({
  pid = process.pid,
  listChildren,
  kill,
  sleep,
  graceMs = 2000,
  pollMs = 100,
  maxDepth = 5
} = {}) {
  const empty = { reaped: [], forced: [], remaining: [] }
  if (typeof listChildren !== 'function' || typeof kill !== 'function' || typeof sleep !== 'function') {
    return { ...empty, error: '回收依赖未注入（listChildren / kill / sleep）' }
  }
  const collect = () => {
    const found = new Set()
    const walk = (parent, depth) => {
      if (depth > maxDepth) return
      for (const raw of listChildren(parent) ?? []) {
        const child = Number(raw)
        if (!Number.isFinite(child) || child <= 0 || child === pid || found.has(child)) continue
        found.add(child)
        walk(child, depth + 1)
      }
    }
    walk('cli', 1)
    return found
  }

  let targets
  try {
    targets = [...collect()]
  } catch (error) {
    return { ...empty, error: `枚举本进程子进程失败：${error?.message ?? String(error)}` }
  }
  /** 没有后代就一个信号都不发 —— 这是"不误杀"的底线，由单测钉住。 */
  if (targets.length === 0) return empty

  const signal = (id, name) => {
    try {
      kill(id, name)
      return true
    } catch {
      return false
    }
  }
  for (const id of targets) signal(id, 'SIGTERM')

  let alive = new Set(targets)
  const deadline = Date.now() + graceMs
  while (alive.size > 0 && Date.now() < deadline) {
    await sleep(pollMs)
    try {
      alive = collect()
    } catch (error) {
      return {
        reaped: targets.filter((id) => !alive.has(id)),
        forced: [],
        remaining: [...alive],
        error: `轮询子进程失败：${error?.message ?? String(error)}`
      }
    }
  }

  const forced = [...alive]
  for (const id of forced) signal(id, 'SIGKILL')
  if (forced.length === 0) return { reaped: targets, forced, remaining: [] }
  await sleep(pollMs)
  let remaining
  try {
    remaining = [...collect()]
  } catch {
    /** 枚举都失败了，只能按"SIGKILL 也没救回来"记账，别假装干净。 */
    remaining = forced
  }
  return { reaped: targets.filter((id) => !remaining.includes(id)), forced, remaining }
}

/**
 * 收尾的"先礼后兵"：回收子进程后**让事件循环自己排空**，只有超过兜底时限仍没退，
 * 才按已算好的退出码硬退。正常路径不触发 `process.exit()` —— 门禁与归档都把 stdout
 * 重定向到文件/管道，立刻硬退会截掉还没 flush 的汇总行和判定行。
 */
export function scheduleBoundedExit({ graceMs = 5000, exit, log = () => {} } = {}) {
  const done = exit ?? ((code) => process.exit(code))
  const timer = setTimeout(() => {
    const code = process.exitCode ?? 0
    log(`事件循环在 ${graceMs}ms 内没排空，按退出码 ${code} 强制退出（上面的日志已落盘）`)
    done(code)
  }, graceMs)
  timer.unref?.()
  return timer
}
