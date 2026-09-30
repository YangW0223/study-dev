/**
 * 小程序上下文内的行为观测：原生弹窗、请求、SSE 分片。
 *
 * 为什么必须注入而不是查 DOM：`wx.showModal` / `showToast` / `showActionSheet`
 * 由开发者工具原生层渲染，不在页面 WXML 树里，`page.$()` 查不到；模块练习的
 * 「本组还有未答题」「建议先学习知识点」「确定交卷吗」和题库不足提示都是这条路径。
 * Taro 的 API 桥在调用时才 `wx[name](...)` 动态取属性（见 taro.js 的 processApis），
 * 所以启动后改写 `wx.*` 能拦到 `Taro.*` 的调用。
 *
 * 拦截后 showModal / showActionSheet 不再真弹，而是按策略回填回调，避免流程卡在
 * 一个自动化点不到的原生弹窗上；策略命中记录会保留，供断言使用。
 */

import { withTimeout } from './context.mjs'

/** 一个 SSE 事件块：`event:` 一行，`data:` 按行拆（多行时逐行前缀），块尾空行分隔。 */
const sseFrame = ({ event, data }) => {
  const lines = [`event:${event}`]
  for (const line of String(data ?? '').split('\n')) lines.push(`data:${line}`)
  return `${lines.join('\n')}\n\n`
}

/**
 * node 侧预处理 mock 规则：把声明式的 `chunks: [{ event, data, delayMs }]` 编成 SSE 文本
 * 的 UTF-8 字节数组。注入上下文里没有可靠的 TextEncoder，所以编码只能在这边做；
 * 推流与 delay 由注入侧按字节还原。没有 chunks 的规则原样返回。
 */
export function prepareMockRule(rule) {
  if (!Array.isArray(rule?.chunks) || rule.chunks.length === 0) return rule
  const delayOf = (chunk) => {
    const value = Number(chunk?.delayMs)
    return Number.isFinite(value) && value > 0 ? value : 0
  }
  const prepared = {
    ...rule,
    chunks: rule.chunks.map((chunk) => ({
      delayMs: delayOf(chunk),
      bytes: Array.from(new TextEncoder().encode(sseFrame(chunk)))
    }))
  }
  /**
   * `endWith` 决定这条流推完包之后怎么收场：`close` = 服务端正常关闭连接（业务侧走
   * `success` → 页面的 `onClose`），`networkError` = 中途断流（走 `fail` → `onError`）。
   * 缺省不结束 —— 场景 11 要靠 `pushStreamChunks` 往"还在跑"的流里补包，自动收尾会把它打死。
   * 写错值直接抛，不静默丢掉：静默丢会让场景以为断网已注入，而流其实永远挂着。
   */
  if (prepared.endWith !== undefined && !['close', 'networkError'].includes(prepared.endWith)) {
    throw new Error(
      `mock 规则的 endWith 只接受 close / networkError，实际收到 ${JSON.stringify(prepared.endWith)}`
    )
  }
  return prepared
}

/**
 * 必须在小程序服务层内自包含，不能引用本模块作用域的任何变量。导出仅为让单测拿到函数体。
 *
 * `scope` 是**观测项开关**（BF-009 定责用的，见 `../../study-dev/bugfix.md`）：注入本身会改写
 * `wx.*`，而本项目已经实锤过一次「观测代码改变导航行为」，所以定责时必须能把某一项单独关掉，
 * 甚至整套撤掉（`uninstall`）后再量一次。缺省 = 全开，即常规回归的行为。
 */
export function installObservation(scope) {
  const g = globalThis
  // 本函数体会被序列化成字符串在小程序服务层执行，只能引用全局对象：
  // 任何模块作用域的常量/函数都不会存在，引用了会在 app 内抛 ReferenceError 并被静默吞掉。
  const ALL_FACETS = ['modal', 'dialog', 'nav', 'request', 'chunk', 'error']
  const wanted = Array.isArray(scope) && scope.length > 0 ? scope : ALL_FACETS
  const blocked = wanted.filter((name) => ALL_FACETS.indexOf(name) < 0)
  if (blocked.length > 0) {
    throw new Error(
      `未知观测项 ${blocked.join('、')}｜可选：${ALL_FACETS.join('、')}（写错一项就整轮按全开跑，等于没做对照）`
    )
  }
  const facetOn = (name) => wanted.indexOf(name) >= 0
  const reuse = g.__e2e && g.__e2e.installed === false ? g.__e2e : null
  if (g.__e2e && !reuse) return 'already'

  const CAPS = {
    dialogs: 60,
    requests: 150,
    responses: 20,
    chunks: 240,
    errors: 20,
    streams: 20,
    navigations: 80
  }

  const state = reuse || {
    dialogs: [],
    requests: [],
    responses: [],
    chunks: [],
    errors: [],
    navigations: [],
    navFaults: [],
    modalPolicy: [],
    mockQueue: [],
    streams: [],
    responseAllow: [],
    /** 放行「请求参数」的接口子串（同 responseAllow 的白名单机制，默认不记）。 */
    paramAllow: [],
    seq: 0,
    /**
     * 场景代次。`reset()` 只清数组，取消不了已经排好的定时器：旧 mock 流/旧 mock 响应
     * 的回调仍引用同一个 `state`，会把包和 toast 写进下一个场景的记录里
     * （2026-09-24 评审第 3 条：污染下一场景的事件序列与归因）。
     * 所有由观测层自己排队的回调都经 `withinScene` 包一层，代次一变就自我了断。
     */
    epoch: 0
  }
  g.__e2e = state
  /** 本轮装了哪几项、被改写过的原函数（`uninstall` 逐项还原用）。 */
  state.scope = wanted.slice()
  state.installed = true
  state.originals = []

  /** 把回调绑定到"当前这一轮场景"：`reset()` 之后它就不再执行。 */
  const withinScene = (fn) => {
    const epoch = state.epoch
    return (...args) => {
      if (state.epoch !== epoch) return undefined
      return fn(...args)
    }
  }

  const cap = (list, item, max) => {
    list.push(item)
    if (list.length > max) list.splice(0, list.length - max)
  }
  const stringify = (value) => {
    if (typeof value === 'string') return value
    try {
      const text = JSON.stringify(value)
      /**
       * `JSON.stringify(undefined)` 与 `JSON.stringify(() => {})` 返回的是 undefined，
       * 直接交给下游读 `.length` 会抛 —— 这段代码跑在 `wx.request` 的包装里，抛出等于
       * 请求根本没发出去（2026-09-24 全量 7 个模块场景因此一起假红）。
       */
      return typeof text === 'string' ? text : ''
    } catch (error) {
      return String(value)
    }
  }
  const trim = (value, max) => {
    const text = stringify(value)
    return text.length > max ? `${text.slice(0, max)}…` : text
  }
  const path = (url) => stringify(url).replace(/^https?:\/\/[^/]+/, '')
  // 按 latin1 逐字节解码：中文题干会成乱码，但 SSE 的事件名是 ASCII，断言只用事件名。
  const decode = (buffer) => {
    try {
      const bytes = new Uint8Array(buffer)
      let text = ''
      for (let i = 0; i < bytes.length; i += 1) text += String.fromCharCode(bytes[i])
      return text
    } catch (error) {
      return ''
    }
  }

  const decideModal = (opts) => {
    const title = stringify(opts.title)
    const content = stringify(opts.content)
    for (const rule of state.modalPolicy) {
      if (rule.used) continue
      if (rule.title && title.indexOf(rule.title) < 0) continue
      if (rule.content && content.indexOf(rule.content) < 0) continue
      if (rule.once !== false) rule.used = true
      return rule.action === 'cancel' ? 'cancel' : 'confirm'
    }
    return 'confirm'
  }

  // 请求 mock：按数组顺序取第一条「method 大小写无关 + 路径精确（或 pathPrefix 前缀）」且未消费的规则。
  // pathPrefix 是给带路径参数的流式接口用的（如 /module_question/{章}/{水平}），
  // 精确匹配要求同时给出完整路径，前缀匹配只比开头，两者都排除 query。
  // 必须每次经 state.mockQueue 查属性：setRequestMocks 是整体替换数组，提前解构会把闭包
  // 定在旧数组上，mock 会静默失效（表现成"配了 500 但走了真实网络"）。
  const pickMock = (method, url) => {
    const purePath = String(url).split('?')[0]
    for (const rule of state.mockQueue) {
      if (rule.used) continue
      if (rule.method && String(rule.method).toUpperCase() !== method) continue
      if (rule.path) {
        if (rule.path !== purePath) continue
      } else if (!rule.pathPrefix || purePath.indexOf(rule.pathPrefix) !== 0) {
        continue
      }
      if (rule.keep !== true) rule.used = true
      return rule
    }
    return null
  }
  const fireMock = (record, result) => {
    const networkError =
      result && typeof result.networkError === 'string' ? result.networkError : null
    // 真实响应的 body 是 JSON 文本在业务侧解析出来的普通对象。mock 有两个坑：
    // ① 跨进程传进来的规则对象原型不是业务侧的 Object.prototype（automator 反序列化的产物），
    //    业务的原型判断（如 reportAdvice 的 isPlainObject）会判 false 并整块丢掉字段；
    // ② 本函数体跑在 automator 的求值上下文里，那里的 JSON.parse 会抛
    //    「Function has non-object prototype 'undefined' in instanceof check」，
    //    所以不能用 JSON 往返做深拷贝，只能逐层用业务 realm 的 Object 重建。
    //    opts 由业务侧（Taro）构造，record.constructor 就是那个 realm 的 Object。
    const AppObject = typeof record.constructor === 'function' ? record.constructor : Object
    const plainify = (value) => {
      if (Array.isArray(value)) return value.map((item) => plainify(item))
      if (value && typeof value === 'object') {
        const out = new AppObject()
        for (const key of Object.keys(value)) out[key] = plainify(value[key])
        return out
      }
      return value
    }
    const data = networkError ? undefined : plainify(result && result.data)
    const payload = networkError
      ? // statusCode 0：真实网络失败没有 HTTP 状态码，但留 null 会让失败诊断显示成
        // 「pending（在途）」，把已失败误读成还没回来。
        { statusCode: 0, errMsg: `request:fail ${networkError}` }
      : { statusCode: result.statusCode, data, errMsg: 'request:ok' }
    // 回调一律异步：真实 wx.request 不会在调用栈里同步回包，同步触发会掩盖竞态
    setTimeout(
      withinScene(() => {
        if (networkError) {
          if (typeof record.fail === 'function') record.fail(payload)
        } else if (typeof record.success === 'function') {
          record.success(payload)
        }
        if (typeof record.complete === 'function') record.complete(payload)
      }),
      0
    )
  }

  // 推流 mock：规则里的 chunks 由 node 侧（Observer.setRequestMocks）预先编码成 number[]，
  // 因为注入上下文里没有可靠的 TextEncoder。这里只负责把字节还原成 ArrayBuffer，
  // 依次交给页面注册的 handler —— 页面的 SSE 解析走的是「字节缓冲 + 按 0x0A0x0A 切块」，
  // 所以推流可以停在任意字节位置，用来验跨包拼接。
  const streamMock = (mock, entry, record) => {
    const handlers = []
    /**
     * 每次请求各自一份生命周期状态。写在规则对象上（以前的做法）会让 `keep: true` 的
     * 规则**继承上一次请求的终止状态**：第一次 abort 之后，第二次命中同一条规则就一包都收不到
     * （2026-09-24 评审第 5 条），"退出重进 / 重试 / 重新连接"这类场景直接被封死。
     */
    const life = { aborted: false, ended: false }
    const deliver = (bytes) => {
      const buffer = new Uint8Array(bytes.length)
      for (let i = 0; i < bytes.length; i += 1) buffer[i] = bytes[i]
      const event = { data: buffer.buffer }
      // 推的包也要进 state.chunks：否则 sseEvents/moduleQuestions 看不到 mock 流，
      // 场景只能断言「页面推进了」而说不出「推进用的是哪一包」。
      cap(state.chunks, { text: decode(buffer.buffer), at: Date.now() }, CAPS.chunks)
      for (const handler of handlers) handler(event)
    }
    const task = {
      abort() {
        life.aborted = true
      },
      onHeadersReceived() {},
      offHeadersReceived() {},
      onChunkReceived(handler) {
        if (typeof handler === 'function') handlers.push(handler)
      }
    }
    /**
     * 推完包之后的收场。只回放调用方自己传的回调（同 fireMock 的约定：给没传回调的调用
     * 补回调会改变基础库的返回形态），并让 `record.complete` 的包装去落 statusCode /
     * settled / errMsg —— 断流那条请求记录如果永远停在 pending，`requestOutcome` 就分不出
     * 「还在推」和「已经断了」。
     *
     * `mock.aborted` 这一道是**防御性的**：正常路径下 `pushNext` 的入口检查已经拦住了
     * 卸载后的推送，只有"页面恰好在收场定时器之间卸载"才走得到这里，测试造不出那个窗口。
     */
    const finish = () => {
      if (life.ended || life.aborted) return
      life.ended = true
      const broken = mock.endWith === 'networkError'
      const payload = broken
        ? { statusCode: 0, errMsg: `request:fail ${mock.errMsg || 'network down'}` }
        : { statusCode: 200, errMsg: 'request:ok', data: '' }
      setTimeout(
        withinScene(() => {
          if (life.aborted) return
          if (broken && typeof record.fail === 'function') record.fail(payload)
          if (!broken && typeof record.success === 'function') record.success(payload)
          if (typeof record.complete === 'function') record.complete(payload)
        }),
        0
      )
    }
    // 登记成「在跑的流」，之后 Observer.pushStreamChunks 可以按原 url 再补包，
    // 用来制造「下一组延迟到达」这类真实时序，而不是只能一次性推完。
    cap(state.streams, { url: entry.url, method: entry.method, deliver, mock, life }, CAPS.streams)
    let index = 0
    const pushNext = () => {
      if (life.aborted) return
      if (index >= mock.chunks.length) {
        if (mock.endWith) finish()
        return
      }
      const chunk = mock.chunks[index]
      const bytes = Array.isArray(chunk.bytes) ? chunk.bytes : []
      index += 1
      // 必须异步：页面是在 Taro.request 返回之后才注册 onChunkReceived，
      // 同步推会一个包都收不到（实测 handlers 为空），且掩盖真实时序。
      setTimeout(
        withinScene(() => {
          if (life.aborted) return
          deliver(bytes)
          pushNext()
        }),
        chunk.delayMs > 0 ? chunk.delayMs : 0
      )
    }
    pushNext()
    return task
  }

  const wx0 = wx
  /** 记下被改写的原函数，`uninstall` 按这个列表逐项还原。 */
  const keep = (name) => {
    if (typeof wx0[name] !== 'function') return false
    state.originals.push([name, wx0[name]])
    return true
  }
  const callbacksOf = (record, kind, result) => {
    if (typeof record.success === 'function') record.success(result)
    if (typeof record.complete === 'function') record.complete(result)
    return Promise.resolve(Object.assign({ errMsg: `${kind}:ok` }, result))
  }

  if (facetOn('modal') && keep('showModal')) {
    wx0.showModal = function (opts) {
      const record = opts || {}
      const action = decideModal(record)
      cap(
        state.dialogs,
        {
          kind: 'modal',
          title: stringify(record.title),
          content: trim(record.content, 300),
          confirmText: stringify(record.confirmText),
          cancelText: stringify(record.cancelText),
          showCancel: record.showCancel !== false,
          action,
          at: Date.now()
        },
        CAPS.dialogs
      )
      return callbacksOf(record, 'showModal', {
        confirm: action === 'confirm',
        cancel: action !== 'confirm'
      })
    }
  }
  if (facetOn('modal') && keep('showActionSheet')) {
    wx0.showActionSheet = function (opts) {
      const record = opts || {}
      cap(
        state.dialogs,
        {
          kind: 'actionSheet',
          content: trim(record.itemList, 300),
          action: 'tapIndex0',
          at: Date.now()
        },
        CAPS.dialogs
      )
      return callbacksOf(record, 'showActionSheet', { tapIndex: 0 })
    }
  }
  // toast / loading 不拦截，只旁路记录：它们不阻塞流程，且真弹才保证截图与人工看到的一致。
  if (facetOn('dialog')) {
    for (const kind of ['showToast', 'showLoading', 'hideToast', 'hideLoading']) {
      if (!keep(kind)) continue
      const original = wx0[kind]
      wx0[kind] = function (opts) {
        const record = opts || {}
        cap(
          state.dialogs,
          { kind, title: stringify(record.title), icon: stringify(record.icon), at: Date.now() },
          CAPS.dialogs
        )
        return original.call(wx0, record)
      }
    }

    /**
     * 导航 API 旁路记录：不改行为，只把每次调用的回调结果留下来。
     *
     * BF-009 的两种解释（服务层真的换不了页 vs 自动化通道没把命令送到）在页面里看不到差别，
     * 但回调序列能分开它们：基础库在跳转成功后又迟到补一次 fail（实测见过）会记成
     * results 里有两条；真失败则只有 fail 且带 errMsg。
     */
  }
  const NAV_ACTIONS = ['navigateTo', 'redirectTo', 'reLaunch', 'switchTab', 'navigateBack']
  const nativeNav = {}
  for (const kind of NAV_ACTIONS) {
    if (typeof wx0[kind] === 'function') nativeNav[kind] = wx0[kind]
  }
  const navArgs = (record) => {
    const out = { url: stringify(record.url) }
    if (typeof record.delta === 'number') out.delta = record.delta
    return out
  }
  /**
   * 导航 API 旁路记录：只旁路**调用方自己传了**的回调。
   *
   * 给没传回调的调用补一个 success/fail/complete 会改变行为 —— 基础库一旦看到回调就不再
   * 走 promise 返回，Taro 的 promisified 路径跟着变，实测把 automator 的 screenshot 通道
   * 一起拖死（2026-09-23：09/13 断言全过、只在 `ctx.shot` 上 30s 超时）。Taro 的调用恰好
   * 都不传回调，所以这里对它们只记「发过这一次导航」，回调结果留空。
   */
  if (facetOn('nav')) {
    for (const kind of Object.keys(nativeNav)) {
      if (!keep(kind)) continue
      const original = nativeNav[kind]
      wx0[kind] = function (opts) {
        const record = opts || {}
        const entry = { action: kind, ...navArgs(record), at: Date.now(), results: [] }
        cap(state.navigations, entry, CAPS.navigations)
        /**
         * `navFaults` 规则命中时，在调用返回之后再补一次**迟到**的失败回调，
         * 用来确定性复现 BF-009 那种「页面已经换过去、回调却报 fail timeout」的形态
         * （自然发生时靠运气，等一轮不一定等到）。
         * 只调调用方自己传进来的 fail/complete：一个都没有时记 `undeliverable`，
         * 让调用方知道"这次注入没能走到业务"，而不是把没测到当成测到了。
         */
        const faultRule = (state.navFaults || []).find(
          (rule) =>
            rule &&
            (!rule.action || rule.action === kind) &&
            (!rule.urlIncludes || stringify(record.url).indexOf(rule.urlIncludes) >= 0)
        )
        let wrapped = null
        const deliver = []
        const business = {}
        for (const via of ['success', 'fail', 'complete']) {
          const previous = record[via]
          if (typeof previous !== 'function') continue
          business[via] = previous
          if (!wrapped) wrapped = Object.assign({}, record)
          wrapped[via] = (res) => {
            cap(entry.results, { via, errMsg: trim(res && res.errMsg, 160) }, 6)
            previous(res)
          }
          if (faultRule && (via === 'fail' || via === 'complete')) deliver.push(via)
        }
        const target = wrapped || record
        const result = original.call(wx0, target)
        if (faultRule) {
          const errMsg = faultRule.errMsg || `${kind}:fail timeout`
          const via = deliver.length ? deliver[0] : null
          setTimeout(
            withinScene(() => {
              /**
               * 注入必须绕开观测包装，直接回放业务自己的回调：走 `target[via]` 会把注入的
               * `fail timeout` 写进 `entry.results`，于是"注入"和"自然发生的故障"在同一行里
               * 分不开（AGENTS 的约定是不写进 results，2026-09-24 评审第 8 条）。
               * 送达与否只记在 `entry.injected` 上。
               */
              if (via && typeof business[via] === 'function') {
                entry.injected = via
                business[via]({ errMsg })
              } else {
                entry.injected = 'undeliverable'
              }
            }),
            Number(faultRule.afterMs) > 0 ? Number(faultRule.afterMs) : 0
          )
        }
        return result
      }
    }
  }
  /**
   * 供 node 侧驱动：直接走服务层自己的 `wx[action]`（不是 automator 的自动化协议）。
   * 这是探针与 `ctx.open()` 的第二条路 —— 结果回调由我们自己传，所以能记进 navigations。
   * 返回值只表示「已发出」，成没成要回读记录与页面栈。
   */
  state.navigate = function (payload) {
    const action = NAV_ACTIONS.indexOf(payload.action) >= 0 ? payload.action : 'reLaunch'
    if (typeof nativeNav[action] !== 'function') return 'unsupported:' + action
    // dispatched：这条是我们从 node 侧发的，success/fail 由我们自己传 ——
    // 它的 results 空着意思是"回调一个都没回来"，与"调用方没传回调"是两种完全不同的结论
    const entry = {
      action,
      url: stringify(payload.url),
      at: Date.now(),
      results: [],
      dispatched: true
    }
    cap(state.navigations, entry, CAPS.navigations)
    const note = (via) => (res) =>
      cap(entry.results, { via, errMsg: trim(res && res.errMsg, 160) }, 4)
    nativeNav[action].call(wx0, {
      url: payload.url,
      success: note('success'),
      fail: note('fail')
    })
    return 'dispatched:' + action
  }

  const originalRequest = wx0.request
  if (facetOn('request') && keep('request')) {
    wx0.request = function (opts) {
      const record = opts || {}
      const entry = {
        seq: (state.seq += 1),
        method: String(record.method || 'GET').toUpperCase(),
        url: path(record.url),
        at: Date.now(),
        statusCode: null,
        // 只有 statusCode 分不开「失败了」和「还没回来」：真实网络失败的回调里没有 statusCode。
        // settled 由 complete 置真（成功/失败/abort 都会走 complete），errMsg 保留失败原因。
        settled: false,
        errMsg: null,
        /** 统一响应体里的业务码与业务提示（只存这两个标量；整份 body 仍按白名单留存）。 */
        code: null,
        msg: null,
        chunked: Boolean(record.enableChunked),
        /** 这条请求被 mock 劫持了，压根没走网络 —— 没有它，"接口挂了"和"场景配了 mock"分不开。 */
        mocked: false
      }
      cap(state.requests, entry, CAPS.requests)

      /**
       * 请求参数只在场景显式放行时留（`allowParams`，与 `responseAllow` 同一套理由：
       * 登录接口体里带手机号与验证码，不能无条件记）。要它是因为**行级归因只能从参数建立**：
       * `fields` 拿不到 class 之外的属性，"页面上少了一行"证明不了少的就是刚操作那道题
       * （2026-09-24 第二轮评审第 6/7 条）。
       */
      if (
        record.data !== undefined &&
        record.data !== null &&
        state.paramAllow.some((needle) => entry.url.indexOf(needle) >= 0)
      ) {
        entry.params = trim(record.data, 1200)
      }

      /**
       * 业务层把「HTTP 2xx 但 `code != 0`」也当失败（`services/request.ts`），只看状态码
       * 会把它判成成功，取题页面再落回「暂无题目」—— 后端故障就被归成数据不足。
       * `msg` 一起记：后端用**同一条业务错误码 1** 既表达「题库没题」也表达真故障
       * （`ErrorConstant.Question.QUESTION_EMPTY`），只凭 code 分不开这两类，
       * 而前者该记 DATA、后者该记 FAIL。基础库的 data 可能是字符串，解析失败就留 null，不猜。
       */
      const readBusiness = (res) => {
        let body = res && res.data
        if (typeof body === 'string') {
          try {
            body = JSON.parse(body)
          } catch (error) {
            return { code: null, msg: null }
          }
        }
        if (!body || typeof body !== 'object') return { code: null, msg: null }
        const value = Number(body.code)
        const code =
          Number.isFinite(value) && (typeof body.code === 'number' || body.code !== '')
            ? value
            : null
        const msg = typeof body.msg === 'string' ? body.msg.slice(0, 120) : null
        return { code, msg }
      }

      const userComplete = record.complete
      record.complete = function (res) {
        entry.statusCode = res && res.statusCode
        entry.settled = true
        entry.errMsg = (res && res.errMsg) || null
        const business = readBusiness(res)
        entry.code = business.code
        entry.msg = business.msg
        // 场景可只留存对账字段：大列表先投影，再沿用 12000 字符上限，不放大内存预算。
        const allowed = state.responseAllow.find(
          (rule) => entry.url.indexOf(typeof rule === 'string' ? rule : rule.needle) >= 0
        )
        let captured = res && res.data
        if (allowed && typeof allowed === 'object' && Array.isArray(allowed.pick)) {
          const pick = (item, keys) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return item
            const selected = {}
            for (const key of keys) selected[key] = item[key]
            return selected
          }
          // 非对象响应不猜结构，保留原值让场景报观测缺口。
          if (captured && typeof captured === 'object' && !Array.isArray(captured)) {
            const data = captured.data
            const projected = Array.isArray(data)
              ? data.map((item) => pick(item, allowed.pick))
              : pick(data, allowed.pick)
            if (projected && !Array.isArray(projected) && allowed.itemPick) {
              for (const [key, keys] of Object.entries(allowed.itemPick)) {
                if (Array.isArray(projected[key])) {
                  projected[key] = projected[key].map((item) => pick(item, keys))
                }
              }
            }
            captured = { code: captured.code, msg: captured.msg, data: projected }
          }
        }
        if (allowed) {
          cap(
            state.responses,
            {
              url: entry.url,
              statusCode: entry.statusCode,
              body: trim(captured, 12000),
              at: Date.now()
            },
            CAPS.responses
          )
        }
        if (typeof userComplete === 'function') return userComplete.call(record, res)
        return undefined
      }

      const mock = pickMock(entry.method, entry.url)
      if (mock) {
        entry.mocked = true
        if (Array.isArray(mock.chunks) && mock.chunks.length > 0) {
          return streamMock(mock, entry, record)
        }
        fireMock(record, mock.result)
        // 最小 RequestTask 桩：现有 chunk 包装代码会对 onChunkReceived 取属性，缺了会炸
        return {
          abort() {},
          onHeadersReceived() {},
          offHeadersReceived() {},
          onChunkReceived() {}
        }
      }

      const task = originalRequest.call(wx0, record)
      if (
        facetOn('chunk') &&
        record.enableChunked &&
        task &&
        typeof task.onChunkReceived === 'function'
      ) {
        const originalChunk = task.onChunkReceived
        task.onChunkReceived = function (handler) {
          return originalChunk.call(task, function (event) {
            const result = typeof handler === 'function' ? handler(event) : undefined
            cap(state.chunks, { text: decode(event && event.data), at: Date.now() }, CAPS.chunks)
            return result
          })
        }
      }
      return task
    }
  }
  // 未捕获异常的兜底记录：小程序里页面卸载阶段抛的错不会回到调用方，
  // 从外部只能看到 `Uncaught [object Object]`，登记这里才能让失败诊断给出真实原因。
  if (facetOn('error') && typeof wx0.onError === 'function' && keep('onError')) {
    wx0.onError(function (message) {
      cap(state.errors, { message: trim(message, 600), at: Date.now() }, CAPS.errors)
    })
  }

  /**
   * 撤掉注入：把 `wx.*` 逐项换回原函数，**已记到的记录保留**（探针要在撤销后继续读现场）。
   * 撤完可以再 `installObservation(scope)` 换一组观测项重装 —— `installed=false` 时走的是
   * 复用同一份 state 的那条路，不会把记录清掉。
   */
  state.uninstall = function () {
    for (var i = 0; i < state.originals.length; i += 1) {
      wx0[state.originals[i][0]] = state.originals[i][1]
    }
    state.originals = []
    state.installed = false
    state.scope = []
    return 'uninstalled'
  }
  return 'installed'
}

/**
 * 可单独关掉的观测项。注入侧 `installObservation` 里那份 `ALL_FACETS` 必须与本表同序同值，
 * 由 `tests/scripts/e2e/observe.test.ts` 钉住（两边漂移会让"关掉某项"变成关掉全部）。
 */
export const OBSERVE_FACETS = Object.freeze(['modal', 'dialog', 'nav', 'request', 'chunk', 'error'])

/** 自检入口的优先级：只挑「调一次没有副作用」的那几项来自证补丁在不在。 */
const SELF_TEST_FACETS_ORDER = Object.freeze(['modal', 'request'])

export class Observer {
  /**
   * @param {{ evaluate: (fn: Function, ...args: unknown[]) => Promise<unknown> }} mp automator 的小程序上下文
   * @param {{ timeoutMs?: number, scope?: string[] | null }} [options] `scope` 见 `OBSERVE_FACETS`
   */
  constructor(mp, { timeoutMs = 30_000, scope = null } = {}) {
    this.mp = mp
    this.timeoutMs = timeoutMs
    /** null / 空数组 = 全开；BF-009 定责时按项关掉。 */
    this.scope = Array.isArray(scope) && scope.length > 0 ? scope : null
    if (this.scope) {
      const bad = this.scope.filter((name) => OBSERVE_FACETS.indexOf(name) < 0)
      // 在进小程序之前就拦：跑到服务层里才抛，错误会被 WebSocket 回调吞成"观测静默全丢"
      if (bad.length > 0) {
        throw new Error(`未知观测项 ${bad.join('、')}｜可选：${OBSERVE_FACETS.join('、')}`)
      }
    }
  }

  #t(promise, label) {
    return withTimeout(promise, this.timeoutMs, label)
  }

  async install(scope = this.scope) {
    await this.#t(this.mp.evaluate(installObservation, scope), '安装观测')
    await this.selfTest(scope)
  }

  /**
   * 撤掉注入（把 `wx.*` 换回原函数），记录保留。BF-009 定责用：中毒的会话必须在
   * "我们的代码完全不在链路上"的状态下再量一次，否则排除不掉注入自身。
   */
  async uninstall() {
    return this.#t(
      this.mp.evaluate(() => {
        const state = globalThis.__e2e
        if (!state) return 'missing'
        if (state.installed === false) return 'already-uninstalled'
        return state.uninstall()
      }),
      '撤销观测'
    )
  }

  /**
   * 自检：真的调一次被改写的入口，确认补丁在跑且记录能落。
   *
   * 观测层的失败方式是「静默全丢」——补丁函数体在 app 内抛错会被 WebSocket 回调吞掉，
   * 整轮回归看起来只是"没有弹窗/没有请求记录"。实测踩过一次（序列化函数体里引用了
   * 模块作用域常量，导致每个被拦截的调用都 ReferenceError）。所以宁可启动就报错。
   *
   * 装了哪几项就得按哪几项自证：`modal` 关着的时候拿 showModal 自检会必然失败，
   * 那不是注入坏了，是自选了对照组。三项都没有可安全触发的入口时明确报 `skipped`，
   * 不拿"没测"当"测过了"。
   */
  async selfTest(scope = this.scope) {
    const active = Array.isArray(scope) && scope.length > 0 ? scope : SELF_TEST_FACETS_ORDER
    const via = active.find((name) => SELF_TEST_FACETS_ORDER.includes(name))
    if (!via) {
      console.log('[E2E] ⚠ 观测自检跳过：本组观测项里没有可安全触发的入口')
      return 'skipped'
    }
    const result = await this.#t(
      this.mp.evaluate((which) => {
        const state = globalThis.__e2e
        if (!state) return JSON.stringify({ ok: false, error: '没有 globalThis.__e2e' })
        const SENTINEL = '__e2e_selftest__'
        try {
          if (which === 'modal') {
            wx.showModal({ title: SENTINEL, content: '', success: () => {} })
          } else {
            wx.request({ url: `/${SENTINEL}`, method: 'GET' })
          }
        } catch (error) {
          return JSON.stringify({
            ok: false,
            error: `调用被改写的 ${which === 'modal' ? 'showModal' : 'request'} 抛错：${error.message}`
          })
        }
        const list = which === 'modal' ? state.dialogs : state.requests
        const index = list.findIndex(
          (item) => (which === 'modal' ? item.title : item.url).indexOf(SENTINEL) >= 0
        )
        const hit = index >= 0
        if (hit) list.splice(index, 1)
        return JSON.stringify({
          ok: hit,
          error: hit
            ? null
            : `${which === 'modal' ? 'showModal' : 'request'} 没被记录（补丁未生效）`
        })
      }, via),
      '观测自检'
    )
    const parsed = typeof result === 'string' ? JSON.parse(result) : result
    if (!parsed.ok) throw new Error(`观测自检失败：${parsed.error}`)
    return via
  }

  /** @param {{title?: string, content?: string, action?: 'confirm'|'cancel', once?: boolean}[]} policies */
  async setModalPolicies(policies = []) {
    await this.#t(
      this.mp.evaluate((list) => {
        globalThis.__e2e.modalPolicy = list
        return 'ok'
      }, policies),
      '设置弹窗策略'
    )
  }

  /** 只对被放行的接口留存响应体，避免观测本身把内存撑大。 */
  async allowResponses(needles = []) {
    await this.#t(
      this.mp.evaluate((list) => {
        globalThis.__e2e.responseAllow = list
        return 'ok'
      }, needles),
      '设置响应留存白名单'
    )
  }

  /**
   * 只对被放行的接口留存**请求参数**。默认不记：登录体里有手机号与验证码，
   * 而参数只在需要行级归因（"这一行就是刚操作那道题"）时才有价值。
   */
  async allowParams(needles = []) {
    await this.#t(
      this.mp.evaluate((list) => {
        globalThis.__e2e.paramAllow = list
        return 'ok'
      }, needles),
      '设置请求参数白名单'
    )
  }

  /**
   * 预置受控响应，让场景不依赖真实后端/AI。规则 `{ method, path | pathPrefix, result | chunks, keep? }`，
   * `result` 是 `{ statusCode, data }`（含 500 等非 2xx）或 `{ networkError }`（走 fail）。
   * `method` 大小写无关；`networkError` 时诊断里的 statusCode 记 0 而不是留空。
   * 路径默认精确匹配（不含 query）；带路径参数的接口用 `pathPrefix` 只比开头。
   *
   * 流式接口改用 `chunks: [{ event, data, delayMs? }]`：这里在 node 侧把每个事件块
   * 编码成 SSE 文本字节（注入上下文里没有可靠 TextEncoder），推流时序由 delayMs 控制。
   * 推完之后用 `endWith` 收场：`networkError` 走 `fail`（可带 `errMsg`，默认 `network down`）、
   * `close` 走 `success`，两者都会把请求记录落成 settled；**不给 `endWith` 就永远挂着**，
   * 因为场景 11 要往"还在跑"的流里 `pushStreamChunks` 补包。
   * 整体替换队列：换规则时必须把要留存的 `keep` 规则一起重发。
   *
   * @param {{method?: string, path?: string, pathPrefix?: string, keep?: boolean, result?: object,
   *   chunks?: {event: string, data?: string, delayMs?: number}[],
   *   endWith?: 'close' | 'networkError', errMsg?: string}[]} rules
   */
  async setRequestMocks(rules = []) {
    await this.#t(
      this.mp.evaluate((list) => {
        globalThis.__e2e.mockQueue = list
        return 'ok'
      }, rules.map(prepareMockRule)),
      '设置请求 mock'
    )
  }

  /**
   * 往一条已经在跑的 mock 流里补包：「下一组延迟到达」这类时序没法靠一次性推完的规则造出来。
   * `path` 传请求记录里的完整路径（不含 query），只喂 method 与路径都一致、且还没收场的流；
   * 返回值是命中的流数量，0 说明流不在（页面已断流、路径写错，或规则带了 `endWith` 已经收场），
   * 调用方应当据此报红。
   *
   * @param {{method?: string, path: string, chunks: {event: string, data?: string, delayMs?: number}[]}} input
   * @returns {Promise<number>}
   */
  async pushStreamChunks({ method = 'GET', path, chunks = [] } = {}) {
    const frames = prepareMockRule({ chunks }).chunks
    return this.#t(
      this.mp.evaluate(
        (payload) => {
          const state = globalThis.__e2e
          if (!state) return 0
          const epoch = state.epoch
          let hit = 0
          for (const stream of state.streams) {
            if (stream.method !== payload.method || stream.url !== payload.url) continue
            /**
             * 已收场（`endWith` 走完）或已 abort 的流不再算命中：真实连接早就断了，
             * 还往里喂包等于让场景误判"流还在跑"，等待态会被假解除。
             */
            if (stream.life.ended || stream.life.aborted) continue
            hit += 1
            for (const frame of payload.frames) {
              setTimeout(
                () => {
                  if (state.epoch !== epoch || stream.life.aborted) return
                  stream.deliver(frame.bytes)
                },
                frame.delayMs > 0 ? frame.delayMs : 0
              )
            }
          }
          return hit
        },
        { method: String(method).toUpperCase(), url: path, frames }
      ),
      '补推 SSE 分片'
    )
  }

  /**
   * 从服务层内部发起一次导航（走页面自己的 `wx[action]`），只等「已发出」。
   *
   * 用途是分清 BF-009 的两种钉死：automator 的 `reLaunch` 走 IDE 自动化协议，
   * 页面内部的 `wx.reLaunch` 走基础库路由。前者不动、后者能动，就说明卡的是自动化通道。
   * 结果不从这里返回（跨 realm 拿不到回调），调用方回读 `read().navigations` 与页面栈。
   *
   * @param {{action?: 'navigateTo'|'redirectTo'|'reLaunch'|'switchTab'|'navigateBack', url: string}} input
   */
  async navigateFromApp({ action = 'reLaunch', url }) {
    return this.#t(
      this.mp.evaluate(
        (payload) => {
          const state = globalThis.__e2e
          if (!state || typeof state.navigate !== 'function') return 'no-observer'
          return state.navigate(payload)
        },
        { action, url }
      ),
      '从页面内发起导航'
    )
  }

  /**
   * 预置「迟到失败」注入规则 `{ urlIncludes, action?, errMsg?, afterMs? }`，
   * 用于确定性复现 BF-009 的形态：跳转已完成、回调之后报 fail。整体替换队列，与 setRequestMocks 同风格；
   * 场景结束要在 finally 里传 [] 清掉，reset() 也会清。
   */
  async setNavigationFaults(rules = []) {
    await this.#t(
      this.mp.evaluate((list) => {
        globalThis.__e2e.navFaults = list
        return 'ok'
      }, rules),
      '设置导航故障注入'
    )
  }

  async reset() {
    return this.#t(
      this.mp.evaluate(() => {
        const state = globalThis.__e2e
        /**
         * 先换代次再清数组：清数组取消不了已经排好的定时器，旧 mock 流/旧 mock 响应的回调
         * 仍引用同一个 state，会把包和 toast 写进下一个场景（评审第 3 条）。换代次之后，
         * 那些回调经 `withinScene` 绑的是旧代次，一律自我了断。
         */
        state.epoch += 1
        state.dialogs.length = 0
        state.requests.length = 0
        state.responses.length = 0
        state.chunks.length = 0
        state.errors.length = 0
        state.navigations.length = 0
        state.navFaults.length = 0
        state.modalPolicy.length = 0
        state.mockQueue.length = 0
        state.streams.length = 0
        return String(Date.now())
      }),
      '清空行为记录'
    )
  }

  /** 读取 since 之后新产生的行为记录；游标用小程序内时钟，两端不同时也不会错位。 */
  async read(since = 0) {
    const raw = await this.#t(
      this.mp.evaluate((cursor) => {
        const state = globalThis.__e2e
        if (!state) return JSON.stringify({ missing: true })
        const after = (list) => list.filter((item) => item.at > cursor)
        /** mock 规则只报"有哪些生效"，不报包体：判读要的是"这条请求该不该走网络"。 */
        const shape = (rule) => {
          const target = rule.path ? rule.path : rule.pathPrefix ? `${rule.pathPrefix}*` : '?'
          return {
            method: rule.method ? rule.method : 'ANY',
            target,
            chunks: Array.isArray(rule.chunks) ? rule.chunks.length : 0,
            endWith: rule.endWith ? rule.endWith : null,
            keep: rule.keep === true,
            used: rule.used === true
          }
        }
        return JSON.stringify({
          serverNow: Date.now(),
          /** 装了哪几项 / 是否已撤销：对照实验的记录必须能自证当时是什么状态。 */
          scope: state.scope || [],
          installed: state.installed !== false,
          dialogs: after(state.dialogs),
          requests: after(state.requests),
          responses: after(state.responses),
          errors: after(state.errors),
          navigations: after(state.navigations),
          mocks: (state.mockQueue || []).map(shape),
          chunks: after(state.chunks).map((item) => item.text)
        })
      }, since),
      '读取行为记录'
    )
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (parsed.missing) throw new Error('观测未安装：小程序上下文内没有 globalThis.__e2e')
    return parsed
  }

  async diagnose() {
    const {
      dialogs,
      requests,
      chunks,
      errors,
      navigations,
      mocks = [],
      scope = [],
      installed = true
    } = await this.read(0)
    const lines = []
    /** 对照实验的现场必须先自证"这一轮装了什么"，否则红/绿都说不清是谁的作用。 */
    if (!installed || scope.length !== OBSERVE_FACETS.length) {
      lines.push(
        `观测项：${installed ? scope.join('、') || '（一项都没装）' : '已全部撤销'}（非默认组合，属对照实验）`
      )
    }
    if (errors.length) {
      lines.push(
        `未捕获异常 ${errors.length} 条：${errors
          .slice(-2)
          .map((e) => e.message)
          .join(' ｜ ')}`
      )
    }
    if (navigations.length) {
      lines.push(
        `页面内导航 ${navigations.length} 次：${navigations
          .slice(-4)
          .map(
            (item) =>
              `${item.action}(${item.url || ''}→${
                item.results.map((r) => `${r.via}:${r.errMsg || ''}`).join('/') || '无回调'
              })`
          )
          .join('、')}`
      )
    }
    if (dialogs.length) {
      lines.push(
        `原生弹窗 ${dialogs.length} 次：${dialogs
          .slice(-4)
          .map((d) => `${d.kind}(${d.title || d.content || d.icon || ''}→${d.action || 'shown'})`)
          .join('、')}`
      )
    }
    if (requests.length) {
      lines.push(
        `最近请求：${requests
          .slice(-6)
          .map((r) => {
            const status = r.statusCode
              ? String(r.statusCode)
              : r.settled
                ? `fail(${r.errMsg || '无 errMsg'})`
                : 'pending'
            /**
             * 2xx 里业务码非 0 是最容易被状态码盖过去的一类（后端拿它同时表达空题库与真故障），
             * 不在诊断行里打出来，判读时就得重新登录发一次 HTTP 才知道。
             */
            const biz =
              r.code !== null && r.code !== undefined && r.code !== 0
                ? `|code=${r.code}${r.msg ? `:${r.msg}` : ''}`
                : ''
            /** 被 mock 劫持的请求一直 pending 不是后端故障，是场景自己配流没推到最后。 */
            const via = r.mocked ? '⌁mock' : ''
            return `${r.method} ${r.url} → ${status}${biz}${via}`
          })
          .join(' | ')}`
      )
    }
    /**
     * 场景配了哪些 mock、哪条还没被消耗 —— 没有这一行，"接口没响应"与"请求被场景自己的
     * mock 吃掉但没推完"在诊断上完全同形（2026-09-24 判模块流卡住时绕的这一圈）。
     */
    if (mocks.length) {
      lines.push(
        `生效 mock 规则 ${mocks.length} 条：${mocks
          .map(
            (m) =>
              `${m.method} ${m.target}` +
              `${m.chunks ? `（推流 ${m.chunks} 包${m.endWith ? `，末尾 ${m.endWith}` : ''}）` : ''}` +
              `｜${m.keep ? '可复用' : m.used ? '已消耗' : '未命中'}`
          )
          .join('、')}`
      )
    }
    if (chunks.length) {
      const events = chunks
        .join('')
        .split(/\r?\n/)
        .filter((line) => line.startsWith('event:'))
        .map((line) => line.slice(6).trim())
      lines.push(`SSE 事件序列：${events.slice(-12).join(' → ') || '（无事件行）'}`)
    } else {
      /**
       * 没收到包时要把"这页本来有没有建流"一起说出来：光看请求行的 pending，
       * 分不清"后端一个字节都没推"和"这一页压根没发流式请求"。
       */
      const streams = requests.filter((r) => r.chunked)
      if (streams.length) {
        lines.push(
          `分块请求 ${streams.length} 次、收到 0 包（${streams
            .slice(-3)
            .map((r) => `${r.url}${r.mocked ? '⌁mock' : ''}`)
            .join('、')}）`
        )
      }
    }
    return lines
  }
}
