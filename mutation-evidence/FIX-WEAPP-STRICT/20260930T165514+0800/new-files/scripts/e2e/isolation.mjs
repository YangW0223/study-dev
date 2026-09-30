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
