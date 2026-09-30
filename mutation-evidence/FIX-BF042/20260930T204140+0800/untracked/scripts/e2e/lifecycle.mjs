/**
 * Node 侧的关闭来源诊断；不记录 RPC 参数、响应、WebSocket reason 或身份信息。
 * @param {{write?: (item: Record<string, unknown>) => unknown, onWriteError?: (error: unknown) => void, now?: () => Date}} options
 */
export function createLifecycleTrace({
  write = () => {},
  onWriteError = () => {},
  now = () => new Date()
} = {}) {
  const history = []
  const connections = new WeakMap()
  const context = {}
  let sequence = 0
  let connectionNumber = 0
  let writeFailed = false

  function record(event, details = {}) {
    const item = { seq: ++sequence, at: now().toISOString(), ...context, event }
    for (const key of ['session', 'method', 'code', 'expected', 'initiator', 'outcome']) {
      if (details[key] !== undefined) item[key] = details[key]
    }
    history.push(item)
    if (history.length > 60) history.shift()
    try {
      write({ ...item })
    } catch (error) {
      if (!writeFailed) {
        writeFailed = true
        onWriteError(error)
      }
    }
  }

  function attach(mp) {
    if (connections.has(mp)) return connections.get(mp)
    const session = `session-${++connectionNumber}`
    connections.set(mp, session)
    let initiator = 'unknown'
    const disconnect = mp.disconnect
    mp.disconnect = function (...args) {
      initiator = 'local-disconnect'
      record('local-disconnect', { session })
      return disconnect.apply(this, args)
    }
    if (typeof mp.close === 'function') {
      const close = mp.close
      mp.close = function (...args) {
        initiator = 'sdk-close'
        record('sdk-close-request', { session })
        return close.apply(this, args)
      }
    }
    // SDK 0.12.1：只旁路关闭命令名；保留原 this、Promise 和调用参数。
    const connection = mp.connection
    if (typeof connection?.send === 'function') {
      const send = connection.send
      connection.send = function (method, ...args) {
        if (method === 'App.exit' || method === 'Tool.close') {
          if (initiator === 'unknown') initiator = 'remote-close-command'
          record('remote-close-command', { session, method })
        }
        return send.call(this, method, ...args)
      }
    }
    const ws = connection?.transport?.ws
    if (typeof ws?.once === 'function') {
      ws.once('close', (code) =>
        record('transport-close', {
          session,
          code: Number.isInteger(code) ? code : null,
          expected: initiator !== 'unknown',
          initiator
        })
      )
    } else {
      record('transport-monitor-unavailable', { session })
    }
    record('connected', { session })
    return session
  }

  return {
    record,
    attach,
    sessionId: (mp) => connections.get(mp),
    setContext(next) {
      for (const key of ['stage', 'scenario', 'phase']) {
        if (next[key] !== undefined) context[key] = next[key]
      }
      record('context')
    },
    snapshot: () => history.map((item) => ({ ...item }))
  }
}
