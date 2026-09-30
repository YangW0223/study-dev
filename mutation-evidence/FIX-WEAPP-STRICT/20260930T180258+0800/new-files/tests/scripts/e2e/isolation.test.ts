import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  prepareIsolatedScenario,
  replaceIsolatedSession,
  releaseAutomationConnection,
  launchWithinDeadline
} from '../../../scripts/e2e/isolation.mjs'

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

describe('隔离与失败收尾的连接生命周期', () => {
  it('计划隔离先断本地连接，只由 CLI 关闭一次窗口，然后重连', async () => {
    const order: string[] = []
    const remoteClose = vi.fn(async () => {})
    await replaceIsolatedSession(
      { disconnect: () => order.push('disconnect'), close: remoteClose },
      {
        closeWindow: async () => {
          order.push('close-window')
        },
        settle: async () => {
          order.push('settle')
        },
        connect: async () => {
          order.push('connect')
        }
      }
    )
    expect(remoteClose).not.toHaveBeenCalled()
    expect(order).toEqual(['disconnect', 'close-window', 'settle', 'connect'])
  })

  it('窗口未关闭成功就停止，不连接另一份模拟器', async () => {
    const connect = vi.fn()
    const settle = vi.fn()
    await expect(
      replaceIsolatedSession(
        { disconnect: vi.fn() },
        {
          closeWindow: async () => {
            throw new Error('CLI close failed')
          },
          settle,
          connect
        }
      )
    ).rejects.toThrow('CLI close failed')
    expect(settle).not.toHaveBeenCalled()
    expect(connect).not.toHaveBeenCalled()
  })

  it('远端关闭超时仍释放 WebSocket，并报告原错误', async () => {
    const disconnect = vi.fn()
    const reportError = vi.fn()
    const error = new Error('关闭 IDE 连接 超时')
    await releaseAutomationConnection(
      { disconnect },
      {
        close: async () => {
          throw error
        },
        reportError
      }
    )
    expect(reportError).toHaveBeenCalledWith(error)
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('远端正常关闭也释放本地连接', async () => {
    const disconnect = vi.fn()
    const reportError = vi.fn()
    await releaseAutomationConnection({ disconnect }, { close: async () => {}, reportError })
    expect(reportError).not.toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })
})

describe('SDK 启动与致命失败退出', () => {
  it('SDK 的 launch 永不返回时，整体启动在上限内失败', async () => {
    await expect(
      launchWithinDeadline(
        { launch: () => new Promise(() => {}) },
        { projectPath: '/tmp/e2e-fixture' },
        5
      )
    ).rejects.toThrow('启动开发者工具自动化连接 超时 5ms')
  })

  it('正常 launch 透传连接', async () => {
    const connection = { disconnect() {} }
    await expect(launchWithinDeadline({ launch: async () => connection }, {}, 50)).resolves.toBe(
      connection
    )
  })

  it('仍有活动句柄时，致命失败日志输出后进程必须以 1 退出', () => {
    const moduleUrl = pathToFileURL(resolve('scripts/e2e/isolation.mjs')).href
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
      import { terminateFailedRun } from ${JSON.stringify(moduleUrl)};
      console.error('E2E startup failed');
      setInterval(() => {}, 10000);
      terminateFailedRun();
    `
      ],
      { encoding: 'utf8', timeout: 5000 }
    )
    expect(result.error).toBeUndefined()
    expect(result.signal).toBeNull()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('E2E startup failed')
  })
})
