import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  classifySessionIdentity,
  classifySessionProbe,
  logoutIfLoggedIn,
  requestSessionProbe,
  SESSION_IDENTITY_VERDICTS,
  SESSION_PROBE_PATH,
  SESSION_PROBE_VERDICTS,
  USER_SESSION_KEY
} from '../../../scripts/e2e/login.mjs'
import { DEFAULTS, readConfig } from '../../../scripts/e2e/env.mjs'

const { VALID, RELOGIN, NO_TOKEN, PREFLIGHT_FAILED } = SESSION_PROBE_VERDICTS
const { MATCH, MISMATCH, UNKNOWN } = SESSION_IDENTITY_VERDICTS

/**
 * 注入函数体在真机上是序列化后执行的：这里同样只用序列化版本，
 * 引用到模块作用域就会在 revive 阶段抛 ReferenceError（和 observe.test.ts 同一套路）。
 */
// eslint-disable-next-line no-new-func
const revive = (fn: Function) => new Function(`return (${fn.toString()})`)()

interface ProbeOptions {
  url: string
  header?: Record<string, string>
  success?: (res: unknown) => void
  fail?: (res: unknown) => void
}

interface HostedGlobals {
  wx: {
    request: ReturnType<typeof vi.fn>
    getStorageSync: ReturnType<typeof vi.fn>
  }
}

const host = globalThis as unknown as HostedGlobals

function installWx(session: unknown) {
  host.wx = {
    request: vi.fn((opts: ProbeOptions) => opts),
    getStorageSync: vi.fn(() => session)
  }
}

afterEach(() => {
  delete (host as unknown as Record<string, unknown>).wx
})

/** 触发注入侧的 wx.request，把回调交回测试自己决定，再等 Promise 落定。 */
async function probeWith(
  deliver: (opts: ProbeOptions) => void,
  url = `http://localhost:2097${SESSION_PROBE_PATH}`
) {
  const promise = revive(requestSessionProbe)(url) as Promise<string>
  await Promise.resolve()
  const opts = host.wx.request.mock.calls[0][0] as ProbeOptions
  deliver(opts)
  return { probe: JSON.parse(await promise) as Record<string, unknown>, opts }
}

const succeed = (statusCode: number, data: unknown) => (opts: ProbeOptions) =>
  opts.success?.({ statusCode, errMsg: 'request:ok', data })

describe('classifySessionProbe', () => {
  it('本地没有 token 时走首次登录，不算故障', () => {
    expect(classifySessionProbe({ hasToken: false })).toBe(NO_TOKEN)
  })

  it('后端 401/403 才判「重登能恢复」', () => {
    expect(classifySessionProbe({ settled: true, statusCode: 401, code: null })).toBe(RELOGIN)
    expect(classifySessionProbe({ settled: true, statusCode: 403, code: null })).toBe(RELOGIN)
  })

  it('2xx 且业务码 0 才算会话有效', () => {
    expect(classifySessionProbe({ settled: true, statusCode: 200, code: 0 })).toBe(VALID)
  })

  /** 评审第 3 条的正题：只有鉴权失败能触发重登，其余一律前置失败。 */
  it('5xx、网络失败、探测没回来都判前置失败，不触发重登', () => {
    const network = { settled: true, statusCode: 0, code: null, errMsg: 'request:fail timeout' }
    expect(classifySessionProbe(network)).toBe(PREFLIGHT_FAILED)
    expect(classifySessionProbe({ settled: true, statusCode: 500, code: null })).toBe(
      PREFLIGHT_FAILED
    )
    // 请求压根没回：不能当成"没 token"去重登
    expect(classifySessionProbe({ settled: false, statusCode: null, code: null })).toBe(
      PREFLIGHT_FAILED
    )
  })

  it('404 与 2xx 但读不到业务码都不能蒙过前置', () => {
    // 探测路径写错/网关改写响应时，statusCode 看着"不是 401"，但会话是否有效其实未知
    expect(classifySessionProbe({ settled: true, statusCode: 404, code: null })).toBe(
      PREFLIGHT_FAILED
    )
    expect(classifySessionProbe({ settled: true, statusCode: 204, code: null })).toBe(
      PREFLIGHT_FAILED
    )
    expect(classifySessionProbe({ settled: true, statusCode: 200, code: 1 })).toBe(PREFLIGHT_FAILED)
  })

  /** 判据的优先级：探测本身没跑完就不能作数，哪怕手上的字段看着像 200/code 0。 */
  it('settled 为假时先于状态码判失败', () => {
    expect(classifySessionProbe({ settled: false, statusCode: 200, code: 0 })).toBe(
      PREFLIGHT_FAILED
    )
  })

  it('HTTP 200 包裹的业务码 401 也归到重登', () => {
    expect(classifySessionProbe({ settled: true, statusCode: 200, code: 401 })).toBe(RELOGIN)
  })
})

/**
 * 「后端认这个 token」与「这个 token 属于我要的学员」是两个判定。合成一个的话，
 * 会话只要是活的就会被复用 —— 2026-09-26 那次整轮写在用户本人账号上就是这么来的。
 */
describe('classifySessionIdentity', () => {
  it('探测手机号与期望账号一致才算匹配', () => {
    expect(classifySessionIdentity({ mobile: '13800001111' }, '13800001111')).toBe(MATCH)
  })

  it('手机号不同判不匹配，即便会话完全有效', () => {
    expect(classifySessionIdentity({ mobile: '13900002222' }, '13800001111')).toBe(MISMATCH)
  })

  it('读不到手机号判 UNKNOWN 而不是放行（缺字段 / null / 空串）', () => {
    expect(classifySessionIdentity({}, '13800001111')).toBe(UNKNOWN)
    expect(classifySessionIdentity({ mobile: null }, '13800001111')).toBe(UNKNOWN)
    expect(classifySessionIdentity({ mobile: '' }, '13800001111')).toBe(UNKNOWN)
  })

  it('脱敏值判不匹配：读不出期望号就不算匹配，两种结局都不会静默复用', () => {
    expect(classifySessionIdentity({ mobile: '138****1111' }, '13800001111')).toBe(MISMATCH)
    // 注入侧的正则只收 11 位纯数字，所以真机上脱敏值根本到不了这里，落成为 null → UNKNOWN
    expect(classifySessionIdentity({ mobile: null }, '13800001111')).toBe(UNKNOWN)
  })

  it('期望账号缺失同样判 UNKNOWN（无期望值时任何会话都不该被认下）', () => {
    expect(classifySessionIdentity({ mobile: '13800001111' }, '')).toBe(UNKNOWN)
    expect(classifySessionIdentity({ mobile: '13800001111' }, undefined)).toBe(UNKNOWN)
  })

  it('两侧多余空白不参与比较', () => {
    expect(classifySessionIdentity({ mobile: ' 13800001111 ' }, '13800001111')).toBe(MATCH)
  })
})

describe('requestSessionProbe（注入侧）', () => {
  it('函数体自包含且用的还是同一个 storage key', () => {
    const source = requestSessionProbe.toString()
    expect(source).toContain(`wx.getStorageSync('${USER_SESSION_KEY}')`)
    expect(() => revive(requestSessionProbe)).not.toThrow()
  })

  it('无 token 时不发请求，直接回报未登录', async () => {
    installWx({ token: '' })
    const promise = revive(requestSessionProbe)('http://localhost:2097/x') as Promise<string>
    expect(JSON.parse(await promise)).toMatchObject({ hasToken: false })
    expect(host.wx.request).not.toHaveBeenCalled()
  })

  it('带上 storage 里的 token 作为 Bearer 头', async () => {
    installWx({ token: 'abc123' })
    const { opts } = await probeWith(succeed(200, { code: 0 }))
    expect(opts.header?.Authorization).toBe('Bearer abc123')
    expect(opts.url).toBe(`http://localhost:2097${SESSION_PROBE_PATH}`)
  })

  it('对象响应体取业务码', async () => {
    installWx({ token: 'abc123' })
    const { probe } = await probeWith(succeed(200, { code: 0, data: { id: 1 } }))
    expect(probe).toMatchObject({ settled: true, statusCode: 200, code: 0 })
  })

  /** 基础库可能把响应体给成字符串，而服务层里 JSON.parse 会抛，所以走正则取字段。 */
  it('字符串响应体也能取到业务码', async () => {
    installWx({ token: 'abc123' })
    const { probe } = await probeWith(succeed(200, '{"code":0,"msg":"ok","data":{"id":1}}'))
    expect(probe).toMatchObject({ statusCode: 200, code: 0 })
  })

  /** 身份维度靠这个字段，取不到就只能判 UNKNOWN —— 两种响应体形态都要能取到。 */
  it('对象响应体从 data.mobile 取到会话所属手机号', async () => {
    installWx({ token: 'abc123' })
    const { probe } = await probeWith(
      succeed(200, { code: 0, data: { studentId: '7', mobile: '13800001111' } })
    )
    expect(probe).toMatchObject({ code: 0, mobile: '13800001111' })
  })

  it('字符串响应体同样取到手机号，脱敏值取不到（落成 null → UNKNOWN）', async () => {
    installWx({ token: 'abc123' })
    const plain = await probeWith(succeed(200, '{"code":0,"data":{"mobile":"13900002222"}}'))
    expect(plain.probe).toMatchObject({ mobile: '13900002222' })

    installWx({ token: 'abc123' })
    const masked = await probeWith(succeed(200, '{"code":0,"data":{"mobile":"138****1111"}}'))
    expect(masked.probe).toMatchObject({ code: 0, mobile: null })
  })

  it('没有 data 层或缺 mobile 时落成 null，不会把"没读到"当成匹配', async () => {
    installWx({ token: 'abc123' })
    const { probe } = await probeWith(succeed(200, { code: 0 }))
    expect(probe).toMatchObject({ code: 0, mobile: null })
    expect(classifySessionIdentity(probe as { mobile: null }, '13800001111')).toBe(UNKNOWN)
  })

  it('fail 回调落成 statusCode 0 并保留 errMsg', async () => {
    installWx({ token: 'abc123' })
    const { probe } = await probeWith((opts) => opts.fail?.({ errMsg: 'request:fail timeout' }))
    expect(probe).toMatchObject({ settled: true, statusCode: 0, errMsg: 'request:fail timeout' })
    expect(classifySessionProbe(probe)).toBe(PREFLIGHT_FAILED)
  })
})

describe('会话探测地址与 dev 构建一致', () => {
  /**
   * 探测必须打在 app 真正连的那个后端上：`config/dev.ts` 改了 API_BASE 而这里没跟上，
   * 前置就会拿另一个后端的答复当判据（假绿），或者干脆连不上（假红）。
   */
  it('DEFAULTS.apiBase 就是 dev 构建里的 API_BASE', () => {
    const devConfig = readFileSync(resolve(process.cwd(), 'config/dev.ts'), 'utf8')
    const declared = /API_BASE:\s*JSON\.stringify\('([^']+)'\)/.exec(devConfig)
    if (!declared) throw new Error('config/dev.ts 里没读到 API_BASE，这条防漂移断言失效了')
    expect(DEFAULTS.apiBase).toBe(declared[1])
  })

  it('readConfig 默认取同值，E2E_API_BASE 可覆盖且不留在末尾斜杠', () => {
    const saved = process.env.E2E_API_BASE
    delete process.env.E2E_API_BASE
    expect(readConfig().apiBase).toBe(DEFAULTS.apiBase)
    process.env.E2E_API_BASE = 'http://192.168.1.8:2097/'
    expect(readConfig().apiBase).toBe('http://192.168.1.8:2097')
    if (saved === undefined) delete process.env.E2E_API_BASE
    else process.env.E2E_API_BASE = saved
  })
})

/**
 * guest 前置：真机上「token 还在但后端已判失效」要等 Redis 里那个 key 自己过期才会出现，
 * 而那会顺手把共享 dev 环境上其他人的会话一起废掉，不能为了取证去删。所以这里用替身 ctx
 * 把两条分支钉住 —— 尤其是「已失效就直接当前未登录态」这条，别让它退化成等退出按钮的假红。
 */
describe('logoutIfLoggedIn（guest 前置）', () => {
  const calls: string[] = []

  function stubCtx(initial: { token: string } | null, clearedOnOpen: boolean) {
    let current = initial
    calls.length = 0
    const ctx = {
      config: { requestTimeoutMs: 50 },
      log: vi.fn(),
      step: async (message: string) => {
        calls.push(`step:${message.slice(0, 4)}`)
      },
      open: async () => {
        calls.push('open')
        if (clearedOnOpen) current = null
      },
      storage: async () => current,
      waitUntil: async (predicate: () => Promise<boolean>) => predicate(),
      waitFor: async () => {
        calls.push('waitFor')
      },
      tap: async () => {
        calls.push('tap')
      },
      expect: {
        dialog: async () => undefined,
        // 本文件钉的是「分支走位」，不是 storage 等待机制本身（那在 context.test.ts）；
        // 桩按"必过"处理，别让分支用例拖进真实轮询超时
        storageEventually: async () => {
          calls.push('expectStorage')
          return null
        },
        path: async () => {
          calls.push('expectPath')
        }
      }
    }
    return ctx as unknown as Parameters<typeof logoutIfLoggedIn>[0]
  }

  it('会话在进设置页时被后端判失效，就直接按未登录态收场，不再等退出按钮', async () => {
    const ctx = stubCtx({ token: 'stale' }, true)
    await logoutIfLoggedIn(ctx)
    expect(calls).toEqual(['step:退出登录', 'open'])
    expect(ctx.log).toHaveBeenCalledWith(expect.stringContaining('已处于未登录态'))
  })

  it('会话仍有效时照旧走完真实退出链路', async () => {
    const ctx = stubCtx({ token: 'live' }, false)
    await logoutIfLoggedIn(ctx)
    expect(calls).toEqual([
      'step:退出登录',
      'open',
      'waitFor',
      'tap',
      'expectStorage',
      // 登出后 app 自己会迟到 600ms switchTab 回「我的」，前置要等这个落点（2026-09-29 场景 01 教训）
      'expectPath'
    ])
    expect(ctx.log).not.toHaveBeenCalledWith(expect.stringContaining('已处于未登录态'))
  })

  it('本来就没有 token 时一次跳转都不做', async () => {
    const ctx = stubCtx(null, false)
    await logoutIfLoggedIn(ctx)
    expect(calls).toEqual([])
  })
})

describe('hasCompletedRealSessionProbe', () => {
  const record = {
    seq: 5,
    method: 'GET',
    url: '/student/current_info',
    mocked: false,
    settled: true,
    statusCode: 200,
    code: 0
  }
  it('本轮真实探测已完成，后面还有在途旁路请求也不误报', async () => {
    const { hasCompletedRealSessionProbe } = await import('../../../scripts/e2e/login.mjs')
    expect(
      hasCompletedRealSessionProbe(
        [record, { ...record, seq: 6, settled: false, statusCode: null }],
        4
      )
    ).toBe(true)
  })
  it('旧记录、mock 和在途记录都不能证明本轮成功', async () => {
    const { hasCompletedRealSessionProbe } = await import('../../../scripts/e2e/login.mjs')
    expect(hasCompletedRealSessionProbe([record], 5)).toBe(false)
    expect(hasCompletedRealSessionProbe([{ ...record, mocked: true }], 4)).toBe(false)
    expect(hasCompletedRealSessionProbe([{ ...record, settled: false }], 4)).toBe(false)
  })
  it('HTTP 与业务失败都不能放行，缺少业务码也不猜成功', async () => {
    const { hasCompletedRealSessionProbe } = await import('../../../scripts/e2e/login.mjs')
    expect(hasCompletedRealSessionProbe([{ ...record, statusCode: 500 }], 4)).toBe(false)
    expect(hasCompletedRealSessionProbe([{ ...record, code: 1 }], 4)).toBe(false)
    expect(hasCompletedRealSessionProbe([{ ...record, code: null }], 4)).toBe(false)
  })
  it('其他方法或相似路径不能冒充会话探测', async () => {
    const { hasCompletedRealSessionProbe } = await import('../../../scripts/e2e/login.mjs')
    expect(hasCompletedRealSessionProbe([{ ...record, method: 'POST' }], 4)).toBe(false)
    expect(
      hasCompletedRealSessionProbe([{ ...record, url: '/student/current_info_other' }], 4)
    ).toBe(false)
  })
})
