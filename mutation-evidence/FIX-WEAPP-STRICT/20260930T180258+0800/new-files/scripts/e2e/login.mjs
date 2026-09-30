/**
 * 登录态：短信验证码直写 Redis 绕过短信通道，再在登录页走真实 UI 登录。
 *
 * 走真实 UI 而不是直接塞一个 token，是因为登录链路本身就是 P2-1 的被测对象；
 * 直写 token 会让「能进 App」和「登录能用」两件事塌成一件。
 */
import { execFileSync } from 'node:child_process'
import { DEFAULTS } from './env.mjs'
import { E2eAssertionError, withTimeout } from './context.mjs'
import { S, ROUTES } from './selectors.mjs'

export const USER_SESSION_KEY = 'user_session'
export const LOGIN_ROUTE = '/subpackages/user/pages/login/index'

const LOGIN_SELECTORS = Object.freeze({
  input: '.login__input',
  checkbox: '.login__checkbox',
  submit: '.login__submit'
})

/**
 * 与 study/scripts/ai-smoke.sh 相同：redis-cli 收到的是 JDK 序列化后的 String
 * （0xac 0xed 0x00 0x05 0x74 0x00 0x06 是短字符串头 + 长度 6），后端按对象读取，
 * 直接 SET 明文验证码后端取不到。
 */
function writeSmsCode(config, mobile, code) {
  const key = `sms_verification_code:${mobile}`
  const payload = Buffer.concat([
    Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x06]),
    Buffer.from(code, 'utf8')
  ])
  execFileSync('docker', ['exec', '-i', config.redisContainer, 'redis-cli', '-x', 'SET', key], {
    input: payload,
    encoding: 'utf8',
    timeout: DEFAULTS.redisTimeoutMs
  })
  execFileSync('docker', ['exec', config.redisContainer, 'redis-cli', 'EXPIRE', key, '300'], {
    encoding: 'utf8',
    timeout: DEFAULTS.redisTimeoutMs
  })
}

export async function isLoggedIn(ctx) {
  const session = await ctx.storage(USER_SESSION_KEY)
  return Boolean(session && session.token)
}

/** 探测接口：只读、无参数，后端对无效 token 直接回 HTTP 401（见 study `api-smoke.sh` 的鉴权负面用例）。 */
export const SESSION_PROBE_PATH = '/student/current_info'

/** 本轮真实探测的完成记录；排除旧记录、mock、在途请求和业务失败。 */
export function hasCompletedRealSessionProbe(records, afterSeq) {
  return records.some(
    (record) =>
      Number.isInteger(record.seq) &&
      record.seq > afterSeq &&
      record.method === 'GET' &&
      String(record.url).split('?')[0] === SESSION_PROBE_PATH &&
      !record.mocked &&
      record.settled === true &&
      record.statusCode === 200 &&
      record.code === 0
  )
}

/** 探测的四种结局，语义刻意窄到只回答"这个 token 还能不能用"。 */
export const SESSION_PROBE_VERDICTS = Object.freeze({
  VALID: 'valid',
  /** token 被后端拒了，重登就能恢复。 */
  RELOGIN: 'relogin',
  /** 本地根本没有 token，走首次登录。 */
  NO_TOKEN: 'no-token',
  /** 后端故障/网络不通/探测接口本身不对 —— 重登掩盖不了，也不能拿它当登录成功。 */
  PREFLIGHT_FAILED: 'preflight-failed'
})

/** 会话身份判定的三种结局。 */
export const SESSION_IDENTITY_VERDICTS = Object.freeze({
  MATCH: 'match',
  /** 会话有效但属于另一个账号 —— 必须重登，不能拿它跑本轮。 */
  MISMATCH: 'mismatch',
  /** 响应里读不到可比对的手机号（缺字段、被脱敏、结构变了）。 */
  UNKNOWN: 'unknown'
})

/**
 * 把一次探测的原始信号归成结局。**纯函数**：真机上"token 过期"要等一天才自然出现一次，
 * 分类对不对只能靠这里逐个喂信号来验。
 *
 * 顺序有讲究：先看有没有网络结局（`settled`/`statusCode`），再看业务码 ——
 * `request.ts` 把非 2xx 也当失败，只看 `code` 会把 500 的 HTML 响应读成"没业务码"放过去。
 *
 * @param {{settled?: boolean, statusCode?: number|null, code?: number|null, errMsg?: string|null, hasToken?: boolean}} probe
 */
export function classifySessionProbe(probe) {
  const { settled = false, statusCode = null, code = null, hasToken = true } = probe
  if (!hasToken) return SESSION_PROBE_VERDICTS.NO_TOKEN
  if (!settled) return SESSION_PROBE_VERDICTS.PREFLIGHT_FAILED
  const status = Number(statusCode)
  // statusCode 0 是观测层给真实网络失败留的记号：请求压根没拿到 HTTP 响应
  if (!Number.isFinite(status) || status === 0) return SESSION_PROBE_VERDICTS.PREFLIGHT_FAILED
  if (status === 401 || status === 403) return SESSION_PROBE_VERDICTS.RELOGIN
  if (status < 200 || status >= 300) return SESSION_PROBE_VERDICTS.PREFLIGHT_FAILED
  // 2xx 但没有业务码：响应不是 R 包裹（网关改写、探测路径错、空 body），会话是否有效其实未知
  if (code === null || code === undefined || Number.isNaN(Number(code))) {
    return SESSION_PROBE_VERDICTS.PREFLIGHT_FAILED
  }
  const business = Number(code)
  if (business === 401 || business === 403) return SESSION_PROBE_VERDICTS.RELOGIN
  if (business === 0) return SESSION_PROBE_VERDICTS.VALID
  // 2xx 且业务码非 0：后端故障或数据异常，同样不该由重登兜
  return SESSION_PROBE_VERDICTS.PREFLIGHT_FAILED
}

/** 身份读不到/对不上时的诊断：和「后端不认」区分开，前者是"不知道在写谁的数"。 */
const identityFailure = (probe, action) =>
  new E2eAssertionError(
    `登录前置失败：${SESSION_PROBE_PATH} 回 HTTP ${probe?.statusCode ?? '无'}、` +
      `业务码 ${probe?.code ?? '无'}，但从响应里${probe?.mobile ? `读到的手机号与本次 STUDENT_MOBILE 不符` : '读不到手机号'}，` +
      `${action}`,
    '前置失败'
  )

/**
 * 会话身份判定：探测回来的手机号与本次运行期望的账号是不是同一个。
 *
 * 和 `classifySessionProbe` 刻意分成两个函数 —— 「后端认这个 token」与「这个 token 属于我要的
 * 学员」是两件事，混成一个就会重新长出"在别人的会话上跑完一整轮、数据写进那个账号"这条路
 * （2026-09-26 真发生过：模拟器挂着的是用户账号的会话，前置只看有没有 token，于是静默复用）。
 *
 * 读不到手机号判 `UNKNOWN` 而不是放行：手机号被网关改写、被脱敏成 `138****1111`、或响应结构
 * 变了，静默复用等于回到旧行为。宁可红在「身份读不到」这一行，也不要一轮写在错账号上的数据。
 *
 * @param {{mobile?: string|null}} probe 探测结果
 * @param {string|null|undefined} expectedMobile 本次运行期望的账号（`STUDENT_MOBILE`）
 */
export function classifySessionIdentity(probe, expectedMobile) {
  const expected = String(expectedMobile ?? '').trim()
  const actual = String(probe?.mobile ?? '').trim()
  if (!expected || !actual) return SESSION_IDENTITY_VERDICTS.UNKNOWN
  return expected === actual ? SESSION_IDENTITY_VERDICTS.MATCH : SESSION_IDENTITY_VERDICTS.MISMATCH
}

/** 探测失败的中文诊断：把「为什么不是重登能解决的」写在红线上，而不是留给下一轮排查。 */
const probeFailure = (probe, action) =>
  new E2eAssertionError(
    `登录前置失败：探测 ${SESSION_PROBE_PATH} 未拿到有效响应` +
      `（HTTP ${probe?.statusCode ?? '无'}、业务码 ${probe?.code ?? '无'}` +
      `${probe?.errMsg ? `、errMsg ${probe.errMsg}` : ''}），` +
      `判为后端故障/网络不通而非 token 失效，${action}`,
    '前置失败'
  )

/**
 * 在小程序服务层里发一次带 Authorization 的 GET，验证**当前会话在后端还认不认**。
 *
 * 不用 node 侧 fetch：那会绕过开发者工具的网络栈和 app 实际用的构建期 API_BASE，
 * 「探测通过但页面全红」就成了新的一对假信号。函数体被序列化进服务层，必须自包含。
 */
// 导出只为让单测拿到函数体（同 observe.mjs 的 installObservation）。
export const requestSessionProbe = (url) =>
  new Promise((resolveProbe) => {
    const session = wx.getStorageSync('user_session')
    const token = (session && session.token) || ''
    const out = (payload) => JSON.stringify(payload)
    const codeOf = (data) => {
      if (!data) return null
      if (typeof data === 'object') {
        const value = Number(data.code)
        return Number.isFinite(value) ? value : null
      }
      // 基础库可能给字符串：JSON.parse 在服务层这一侧会抛，改抓字段
      const matched = /"code"\s*:\s*(-?\d+)/.exec(String(data))
      return matched ? Number(matched[1]) : null
    }
    /**
     * 会话属于哪个账号：`/student/current_info` 回的是 `R<StudentUser>`，手机号在 `data.mobile`
     * 且后端不脱敏（`StudentUser.mobile` 没有 `@JsonIgnore`）。字符串响应体走正则，理由同 codeOf。
     * 只接受 11 位纯数字，`138****1111` 这类脱敏值一律读不出来 → 上层判 UNKNOWN。
     */
    const mobileOf = (data) => {
      if (!data) return null
      if (typeof data === 'object') {
        const inner = data.data
        return inner && typeof inner === 'object' && typeof inner.mobile === 'string'
          ? inner.mobile
          : null
      }
      const matched = /"mobile"\s*:\s*"(\d{11})"/.exec(String(data))
      return matched ? matched[1] : null
    }
    if (!token) {
      resolveProbe(
        out({ hasToken: false, settled: false, statusCode: null, code: null, mobile: null })
      )
      return
    }
    try {
      wx.request({
        url,
        method: 'GET',
        timeout: 8000,
        header: { Authorization: `Bearer ${token}` },
        success: (res) =>
          resolveProbe(
            out({
              hasToken: true,
              settled: true,
              statusCode: res && res.statusCode,
              code: codeOf(res && res.data),
              mobile: mobileOf(res && res.data),
              errMsg: (res && res.errMsg) || null
            })
          ),
        fail: (res) =>
          resolveProbe(
            out({
              hasToken: true,
              settled: true,
              statusCode: 0,
              code: null,
              mobile: null,
              errMsg: String((res && res.errMsg) || 'request:fail')
            })
          )
      })
    } catch (error) {
      resolveProbe(
        out({
          hasToken: true,
          settled: false,
          statusCode: null,
          code: null,
          mobile: null,
          errMsg: error.message
        })
      )
    }
  })

/** 取回一次探测结果；跨进程调用卡死也归成「探测没回来」，不放开前置。 */
async function probeSession(ctx, config) {
  let raw = null
  try {
    raw = await withTimeout(
      ctx.mp.evaluate(requestSessionProbe, `${config.apiBase}${SESSION_PROBE_PATH}`),
      ctx.config.callTimeoutMs,
      '会话探测'
    )
  } catch (error) {
    return { hasToken: true, settled: false, statusCode: null, code: null, errMsg: error.message }
  }
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (error) {
    return { hasToken: true, settled: false, statusCode: null, code: null, errMsg: error.message }
  }
}

/** 真实走一遍登录页，成功后本地会话里应有 token。 */
export async function login(ctx, config) {
  await ctx.step('登录（真实走登录页 UI）')
  await ctx.open(LOGIN_ROUTE)
  await ctx.expect.element(LOGIN_SELECTORS.input, { atLeast: 2, label: '登录页输入框' })

  await ctx.type(LOGIN_SELECTORS.input, config.studentMobile, { index: 0, label: '填手机号' })

  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')
  writeSmsCode(config, config.studentMobile, code)
  ctx.log('已写入 Redis 短信验证码（300 秒过期），跳过真实短信通道')
  await ctx.type(LOGIN_SELECTORS.input, code, { index: 1, label: '填验证码' })

  // 协议勾选框默认未勾选，不点则提交被前端拦成 toast，登录链路走不完。
  if (await ctx.has(LOGIN_SELECTORS.checkbox)) {
    await ctx.tap(LOGIN_SELECTORS.checkbox, { label: '勾选用户协议' })
  }

  await ctx.tap(LOGIN_SELECTORS.submit, { label: '提交登录' })
  // 轮询等 token 落地，不再 sleep(5000) 后一次性判：登录+落 storage 快时 1-2 秒就完成，
  // 慢时（冷启动建号、后端抖）5 秒又不够 —— 固定时长两头赌，轮询只付实际需要的时间。
  await ctx.expect.storageEventually(USER_SESSION_KEY, (value) => Boolean(value && value.token), {
    timeout: 15000,
    label: '登录后 user_session.token'
  })
  /**
   * 等 app 自己的迟到导航：登录成功后 login/index.tsx 在 800ms 后调 navigateBack 返回
   * 来源页。自动化里登录页是 reLaunch 进的（空栈），这次 navigateBack 必然失败收场，但
   * **调用本身迟到** —— 不等它走完就开跑场景，开局第一次跳转会被它撞上（2026-09-29 实测：
   * 旧版 sleep(5000) 是在无意中等它，改 storageEventually 后没人等了）。等「观测记录里
   * 出现这条 navigateBack」才算落定，成败都算；app 改掉收场方式时这里最多多等一个超时，
   * 不会假红也不会假绿。
   */
  await ctx.waitUntil(
    async () => {
      const { navigations } = await ctx.observer.read(0)
      return navigations.some((item) => item.action === 'navigateBack')
    },
    { timeout: 5000 }
  )
}

/**
 * 走 app 自己的退出登录来拿未登录态。
 *
 * 不用 clearStorageSync 或重启项目：退出登录会调 `useUserStore.clearSession()`，
 * 内存态和 storage 一起清干净，未登录分支才测得准；顺带把登出链路本身也覆盖了。
 * 确认弹窗由 observe.mjs 的拦截按默认策略自动点掉。
 */
export async function logoutIfLoggedIn(ctx) {
  if (!(await isLoggedIn(ctx))) {
    ctx.log('当前已是未登录态，跳过退出登录')
    return
  }
  await ctx.step('退出登录（走设置页真实入口）')
  // 有 token 但已被后端 401 打回时，进设置页会再次被 request.ts 清态并带回登录页 ——
  // 那正是这里想要的结果，不能按「导航没生效」算。
  await ctx.open(ROUTES.setting, { allowLanding: [ROUTES.setting, ROUTES.login] })
  /**
   * 过期会话在进设置页时就被 request.ts 清掉了，这**已经是未登录态**：再等退出按钮只会
   * 等到一次假红（guest 场景真正要的前置条件已经满足）。给一个短窗口让它落定。
   */
  if (await ctx.waitUntil(async () => !(await isLoggedIn(ctx)), { timeout: 4000 })) {
    ctx.log('会话已被后端判失效，进设置页即被清态，已处于未登录态')
    return
  }
  await ctx.waitFor(S.setting.logout, { timeout: ctx.config.requestTimeoutMs })
  await ctx.tap(S.setting.logout, { label: '点退出登录' })
  await ctx.expect.dialog({ kind: 'modal', title: '退出登录', label: '退出登录二次确认' })
  // 同 login()：轮询等会话清干净，替代 sleep(1500) 后一次性判
  await ctx.expect.storageEventually(USER_SESSION_KEY, (value) => !value || !value.token, {
    timeout: 8000,
    label: '退出登录后已无 token'
  })
  /**
   * 等 app 自己的迟到导航并顺手钉住它：setting/index.tsx 在清会话后 600ms 才 switchTab
   * 回「我的」。旧版 sleep(1500) 是在无意中等它；改成 storageEventually 后没人等了 ——
   * 2026-09-29 场景 01 开局被这次迟到的 switchTab 撞上（0 断言红在「首页栏目标题」、
   * 现场停在 pages/my/index，诊断里的 switchTab(/pages/my/index) 就是它）。所以这里等
   * 落地并断言：产品哪天改了登出落点，这里红，比让下一个场景开局莫名红强。
   */
  await ctx.expect.path('pages/my/index', { label: '登出后 app 自己跳「我的」' })
}

/**
 * 登录前置：先验会话，再决定复用 / 重登 / 报前置失败。
 *
 * 「storage 里有 token」不等于「后端还认这个 token」——旧实现只判前者，于是过期会话
 * 会带着整轮回归去撞 401，红点落在离根因很远的元素断言上。5xx 与网络不通**不重登**：
 * 重登会把后端故障洗成一次绿色通过。
 *
 * 认下来之后还要问「是哪个账号」：`ensureLoggedIn` 曾在模拟器里静默复用了另一个人
 * （用户本人账号）的会话，整轮回归的数据写进了那个账号。所以复用要求身份匹配，
 * 登录后也要求身份匹配 —— 登录页填的就是期望手机号，后端却回另一个号，那是链路串号，
 * 必须红，不能让「登录成功」把它盖过去。
 */
export async function ensureLoggedIn(ctx, config) {
  const { VALID, RELOGIN, NO_TOKEN, PREFLIGHT_FAILED } = SESSION_PROBE_VERDICTS
  const { MATCH, MISMATCH, UNKNOWN } = SESSION_IDENTITY_VERDICTS
  if (await isLoggedIn(ctx)) {
    const before = await probeSession(ctx, config)
    const verdict = classifySessionProbe(before)
    if (verdict === VALID) {
      const identity = classifySessionIdentity(before, config.studentMobile)
      if (identity === MATCH) {
        ctx.log(`复用已有登录态（${SESSION_PROBE_PATH} 探测通过且账号匹配），跳过登录`)
        return
      }
      if (identity === UNKNOWN) {
        ctx.log(`会话有效但从响应里读不到手机号：${JSON.stringify(before)}`)
        throw identityFailure(before, '不能带着身份不明的会话进场景（静默复用等于回到旧行为）')
      }
      // MISMATCH：会话属于另一个账号，落到下面重走登录页；不把两个手机号打进日志
      ctx.log(`会话有效但属于另一个账号（与本次 STUDENT_MOBILE 不符），重走登录页`)
    } else if (verdict === PREFLIGHT_FAILED) {
      ctx.log(`会话探测未通过且不像 token 失效：${JSON.stringify(before)}`)
      throw probeFailure(before, '不重登（重登会把后端故障洗成一次绿色通过）')
    }
    // NO_TOKEN：storage 与探测读到的是两份状态（前一步刚被 401 清掉），按未登录处理即可
    if (verdict === RELOGIN) {
      ctx.log(`已有 token 但后端不认（HTTP ${before?.statusCode}），重走登录页`)
    }
  } else {
    ctx.log('本地无 token，走登录页')
  }
  await login(ctx, config)
  /** 登录页报成功之后必须再探测一次：`login()` 只看 storage 落没落 token，看不到后端认不认。 */
  const after = await probeSession(ctx, config)
  const afterVerdict = classifySessionProbe(after)
  if (afterVerdict === NO_TOKEN) {
    throw new E2eAssertionError('登录后本地仍无 token，登录链路没走通', '前置失败')
  }
  if (afterVerdict !== VALID) {
    throw probeFailure(
      after,
      afterVerdict === RELOGIN
        ? '且重登之后后端依旧拒绝该会话（登录成功但 token 不可用）'
        : '登录虽报成功，但不能带着无效会话进场景'
    )
  }
  const afterIdentity = classifySessionIdentity(after, config.studentMobile)
  if (afterIdentity === MISMATCH) {
    throw identityFailure(after, '登录页填的是期望账号，后端却把会话落到另一个账号，这是串号')
  }
  if (afterIdentity === UNKNOWN) {
    throw identityFailure(after, '登录后也读不到会话归属，无法确认写数据的是哪个账号')
  }
  ctx.pass(`登录后会话探测通过且账号匹配（${SESSION_PROBE_PATH}）`)
}
