import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { createLifecycleTrace } from '../../../scripts/e2e/lifecycle.mjs'

function fixture() {
  const ws = new EventEmitter()
  const result = Promise.resolve('unchanged')
  const connection = {
    transport: { ws },
    send: vi.fn<(...args: unknown[]) => Promise<string>>(() => result)
  }
  const mp = { connection, disconnect: vi.fn(), close: vi.fn(() => result) }
  return { mp, ws, connection, result }
}

describe('自动化生命周期诊断', () => {
  it('无本地关闭意图的 WebSocket 断连记录为 unexpected，保留会话与关闭码', () => {
    const records: object[] = []
    const trace = createLifecycleTrace({ write: (item) => records.push(item) })
    const f = fixture()
    trace.setContext({ scenario: '15-module-offline', stage: 'scenario' })
    const id = trace.attach(f.mp)
    f.ws.emit('close', 1006, Buffer.from('PRIVATE_REASON'))
    expect(trace.snapshot().at(-1)).toMatchObject({
      event: 'transport-close',
      session: id,
      scenario: '15-module-offline',
      stage: 'scenario',
      code: 1006,
      expected: false,
      initiator: 'unknown'
    })
    expect(JSON.stringify(records)).not.toContain('PRIVATE_REASON')
  })

  it('框架先断本地连接时记录意图，再记录 WebSocket 正常关闭', () => {
    const trace = createLifecycleTrace()
    const f = fixture()
    f.mp.disconnect.mockImplementation(() => f.ws.emit('close', 1000))
    trace.attach(f.mp)
    f.mp.disconnect()
    const events = trace.snapshot()
    expect(events.slice(-2).map((item) => item.event)).toEqual([
      'local-disconnect',
      'transport-close'
    ])
    expect(events.at(-1)).toMatchObject({ expected: true, initiator: 'local-disconnect' })
    expect(f.mp.disconnect).toBeDefined()
  })

  it('SDK close 与远端 App.exit / Tool.close 均留下发起记录，原调用与 Promise 不改写', () => {
    const trace = createLifecycleTrace()
    const f = fixture()
    trace.attach(f.mp)
    expect(f.mp.close()).toBe(f.result)
    expect(f.connection.send('App.exit', { secret: 'PRIVATE_PAYLOAD' })).toBe(f.result)
    f.connection.send('Tool.close')
    f.ws.emit('close', 1000)
    expect(
      trace
        .snapshot()
        .filter((item) => item.event === 'remote-close-command')
        .map((item) => item.method)
    ).toEqual(['App.exit', 'Tool.close'])
    expect(trace.snapshot().at(-1)).toMatchObject({ expected: true, initiator: 'sdk-close' })
    expect(f.connection.send).toBeDefined()
    expect(JSON.stringify(trace.snapshot())).not.toContain('PRIVATE_PAYLOAD')
  })

  it('普通 RPC 参数不进入日志，调用 this、参数与返回值原样保留', () => {
    const trace = createLifecycleTrace()
    const f = fixture()
    const send = f.connection.send
    trace.attach(f.mp)
    const params = { token: 'PRIVATE_TOKEN', mobile: 'PRIVATE_PHONE' }
    expect(f.connection.send('App.callFunction', params)).toBe(f.result)
    expect(send).toHaveBeenCalledWith('App.callFunction', params)
    expect(send.mock.contexts[0]).toBe(f.connection)
    expect(JSON.stringify(trace.snapshot())).not.toContain('PRIVATE_TOKEN')
    expect(JSON.stringify(trace.snapshot())).not.toContain('PRIVATE_PHONE')
  })

  it('同一连接不重复包装，旧会话关闭不会误认成新会话', () => {
    const trace = createLifecycleTrace()
    const old = fixture(),
      fresh = fixture()
    const oldId = trace.attach(old.mp)
    expect(trace.attach(old.mp)).toBe(oldId)
    const newId = trace.attach(fresh.mp)
    old.ws.emit('close', 1006)
    expect(trace.snapshot().at(-1)?.session).toBe(oldId)
    fresh.ws.emit('close', 1006)
    expect(trace.snapshot().at(-1)?.session).toBe(newId)
  })

  it('磁盘写入失败仍保留 Node 侧快照，不干扰自动化关闭', () => {
    const onWriteError = vi.fn()
    const trace = createLifecycleTrace({
      write: () => {
        throw new Error('disk failed')
      },
      onWriteError
    })
    const f = fixture()
    trace.attach(f.mp)
    f.mp.disconnect()
    expect(onWriteError).toHaveBeenCalledTimes(1)
    expect(trace.snapshot().at(-1)?.event).toBe('local-disconnect')
    expect(f.mp.disconnect).toBeDefined()
  })

  it('有界快照与返回副本避免失败 JSON 被后续事件污染', () => {
    const trace = createLifecycleTrace({ now: () => new Date('2026-09-30T12:00:00Z') })
    for (let i = 0; i < 75; i++) trace.record('test', { session: i })
    const snapshot = trace.snapshot()
    expect(snapshot).toHaveLength(60)
    expect(snapshot[0].seq).toBe(16)
    expect(snapshot.at(-1)?.at).toBe('2026-09-30T12:00:00.000Z')
    snapshot[0].session = -1
    expect(trace.snapshot()[0].session).toBe(15)
  })
})
