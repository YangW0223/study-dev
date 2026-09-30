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

/** 计划重建只关闭一次项目窗口，SDK 端先断本地传输，不向 IDE 再发 App.exit/Tool.close。 */
export async function replaceIsolatedSession(mp, { closeWindow, settle, connect }) {
  mp.disconnect()
  await closeWindow()
  await settle()
  await connect()
}

/** 远端关闭卡住或报错时，也必须释放本地 WebSocket，避免失败后的进程永久存活。 */
export async function releaseAutomationConnection(mp, { close, reportError }) {
  try {
    await close()
  } catch (error) {
    reportError(error)
  } finally {
    mp.disconnect()
  }
}

/** SDK 的版本检查也可能不返回；给整个 launch 加上限，而不只限制它的连接轮询。 */
export function launchWithinDeadline(automator, options, timeoutMs) {
  return withTimeout(automator.launch(options), timeoutMs, '启动开发者工具自动化连接')
}

/** launch 内部未返回的连接无法取得句柄；失败日志输出后兜底退出，避免 CI 一直等。 */
export function terminateFailedRun() {
  setTimeout(() => process.exit(1), 1000).unref()
}
