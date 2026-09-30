import { describe, expect, it, vi } from 'vitest'
import { prepareIsolatedScenario } from '../../../scripts/e2e/isolation.mjs'

function fixture() {
  let connected = true
  let calibrated = true
  const phases: string[] = []
  const reset = vi.fn(async () => {
    connected = true
    calibrated = false
  })
  const calibrate = vi.fn(async () => {
    if (!connected) throw new Error('no connection')
    calibrated = true
  })
  const bootstrap = vi.fn(async (phase: string) => {
    if (!calibrated) throw new Error('uncalibrated session')
    phases.push(phase)
  })
  return { reset, calibrate, bootstrap, phases }
}

describe('prepareIsolatedScenario', () => {
  it('第一场景复用已校准连接，但仍执行所属阶段的前置', async () => {
    const f = fixture()
    await prepareIsolatedScenario({ ...f, index: 0, phase: 'guest' })
    expect(f.reset).not.toHaveBeenCalled()
    expect(f.calibrate).not.toHaveBeenCalled()
    expect(f.phases).toEqual(['guest'])
  })
  it('后续场景必须先重建并校准，guest/auth 均按自己的阶段执行', async () => {
    const f = fixture()
    await prepareIsolatedScenario({ ...f, index: 1, phase: 'auth' })
    await prepareIsolatedScenario({ ...f, index: 2, phase: 'guest' })
    expect(f.reset).toHaveBeenCalledTimes(2)
    expect(f.calibrate).toHaveBeenCalledTimes(2)
    expect(f.phases).toEqual(['auth', 'guest'])
  })
  it('重建失败不能继续校准或进入场景', async () => {
    const f = fixture()
    f.reset.mockRejectedValueOnce(new Error('launch failed'))
    await expect(prepareIsolatedScenario({ ...f, index: 1, phase: 'auth' })).rejects.toThrow(
      'launch failed'
    )
    expect(f.calibrate).not.toHaveBeenCalled()
    expect(f.bootstrap).not.toHaveBeenCalled()
  })
  it('校准失败不能继续登录或执行场景', async () => {
    const f = fixture()
    f.calibrate.mockRejectedValueOnce(new Error('calibration failed'))
    await expect(prepareIsolatedScenario({ ...f, index: 1, phase: 'auth' })).rejects.toThrow(
      'calibration failed'
    )
    expect(f.bootstrap).not.toHaveBeenCalled()
  })
  it('会话有效性与账号归属前置失败必须原样向上传递', async () => {
    const f = fixture()
    f.bootstrap.mockRejectedValueOnce(new Error('identity mismatch'))
    await expect(prepareIsolatedScenario({ ...f, index: 1, phase: 'auth' })).rejects.toThrow(
      'identity mismatch'
    )
  })
})
