/**
 * BF-040 欠的三页（阶段通知 / 错题本 / 练习报告）真实后端 AI 正向态，加 BF-043 的前端可见契约。
 *
 * 只经 `--probe=` 挂载：这里显式清空请求 mock，走的是真接口。前两页命中当天冒烟已落库的行
 * （复用，不产生 completion），练习报告那页按快照指纹判复用 —— 未命中时会有一次真实生成，
 * 读数里必须写清 `reused` 的实际值，不能默认它零成本。
 */
import { S, ROUTES, detailUrl } from '../selectors.mjs'
import { E2eAssertionError, E2eDataError } from '../context.mjs'
import { requestOutcome } from '../entry.mjs'

const STAGE_NOTICE = '/student/study_stage_notice/'
const ERROR_BOOK_AI = '/student/error_book_ai_advice'
const STUDY_REPORT_AI = '/student/study_report_ai_advice'
const EXERCISE_REPORT_AI = '/do_question_result/ai_advice'
const SNAPSHOT_KEY = 'exercise_report_snapshot'

const NOTICE_TEXT = '.learning-path-card__notice-text'
const ERROR_BOOK_AI_CONTENT = '.error-book-panel__ai-content'
const ERROR_BOOK_AI_ERROR = '.error-book-panel__ai-error'
const LEARN_REPORT_AI_CONTENT = '.learn-report__ai-content'
const LEARN_REPORT_AI_ERROR = '.learn-report__ai-error'

/** BF-043 修的是「接口上两次读到的生成时间差一秒」，前端能观测到的只有这个字符串。 */
const SECOND_PRECISION = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/

export default {
  id: 'bf040-remaining-ai-pages',
  name: 'BF-040 三页真实 AI 正向态与 BF-043 生成时间',
  phase: 'auth',

  async run(ctx) {
    const { courseCode, courseTitle } = ctx.fixtures
    await ctx.init({
      allowResponses: [STAGE_NOTICE, ERROR_BOOK_AI, STUDY_REPORT_AI, EXERCISE_REPORT_AI]
    })
    await ctx.observer.setRequestMocks([])

    /**
     * 一页一测：卡片可见 → 无失败态 → 请求已落定且成功 → 非 mock → 业务码 0 → 真实生成 → 正文非空。
     *
     * 顺序是有意的：`waitForRequest` 一匹配到**发出**的记录就返回，真实 AI 接口在几十秒内
     * 都是 `settled=false`，先断请求等于把「还没回来」读成「失败」（2026-10-01 第一次跑就红在这儿）。
     *
     * 阶段通知的 `notice-text` 在失败态也会渲染（`LearningPathCard` 把「学习建议暂不可用」放在同一个
     * class 下），所以"卡片可见"不能单独当正向判据 —— 紧跟其后的失败态计数才是判别力所在。
     */
    const readAiCard = async ({ label, needle, method, content, error, blank }) => {
      await ctx.expect.element(content, {
        atLeast: 1,
        timeout: 90_000,
        label: `${label} AI 内容已展示`
      })
      await ctx.expect.equal(await ctx.count(error), 0, `${label} 不显示 AI 失败态`)
      await ctx.expect.ok(
        await ctx.waitUntil(
          async () => {
            const record = await ctx.lastRequestRecord(needle, { method })
            return !!record?.settled
          },
          { timeout: 90_000 }
        ),
        `${label} AI 请求已落定`
      )
      const record = await ctx.lastRequestRecord(needle, { method })
      await ctx.expect.ok(
        requestOutcome(record) === 'ok',
        `${label} AI 请求成功（HTTP ${record?.statusCode ?? '无'}）`
      )
      await ctx.expect.ok(record?.mocked !== true, `${label} AI 响应来自真实后端`)
      const body = await ctx.response(needle)
      await ctx.expect.ok(body?.code === 0, `${label} AI 业务码 0`)
      const data = body?.data
      await ctx.expect.ok(data?.aiGenerated === true, `${label} 标记为真实生成`)
      await ctx.expect.ok(
        SECOND_PRECISION.test(String(data?.generatedAt ?? '')),
        `${label} generatedAt 是秒精度（BF-043）`
      )
      await ctx.expect.ok(
        typeof blank(data) === 'string' && blank(data).trim().length > 0,
        `${label} AI 正文非空`
      )
      await ctx.step(`${label}：reused=${data?.reused}`)
      return data
    }

    await ctx.step('阶段通知：学习路径卡片展示真实 AI 通知')
    await ctx.open(detailUrl({ courseCode, title: courseTitle }))
    await readAiCard({
      label: '阶段通知',
      needle: `${STAGE_NOTICE}${courseCode}`,
      method: 'GET',
      content: NOTICE_TEXT,
      error: S.learningPath.noticeError,
      blank: (data) => data?.notice
    })
    await ctx.shot('stage-notice')

    await ctx.step('错题本：AI 复盘卡片展示真实内容')
    await ctx.open(detailUrl({ courseCode, title: courseTitle, tab: 'errors' }))
    if (await ctx.has(S.errorBook.empty)) {
      throw new E2eDataError(
        `错题本为空，AI 复盘没有输入（学员在 ${courseCode} 下需要至少一道错题）`
      )
    }
    await readAiCard({
      label: '错题本',
      needle: ERROR_BOOK_AI,
      method: 'GET',
      content: ERROR_BOOK_AI_CONTENT,
      error: ERROR_BOOK_AI_ERROR,
      blank: (data) => data?.summary
    })
    await ctx.shot('error-book-ai')

    await ctx.step('学习报告：服务层两次读取，核对 generatedAt 不再漂秒')
    const readReportAdvice = async () => {
      const res = await ctx.observer.requestFromApp({
        apiBase: ctx.config.apiBase,
        method: 'GET',
        path: '/student/study_report_ai_advice'
      })
      const code = Number(res.data?.code)
      if (!res.ok || res.statusCode !== 200 || code !== 0) {
        throw new E2eAssertionError(
          `学习报告 AI 读取没成功（HTTP ${res.statusCode ?? '无'}｜code=${code}）`,
          '前置失败'
        )
      }
      return res.data?.data
    }
    const reads = [await readReportAdvice(), await readReportAdvice()]
    await ctx.expect.ok(
      reads.every((item) => SECOND_PRECISION.test(String(item?.generatedAt ?? ''))),
      '两次响应 generatedAt 均为秒精度字符串'
    )
    await ctx.expect.equal(
      reads[0]?.generatedAt,
      reads[1]?.generatedAt,
      '两次响应 generatedAt 逐字相等（BF-043）'
    )
    await ctx.step(`学习报告复用读数：reused=${reads[0]?.reused}/${reads[1]?.reused}`)

    await ctx.step('练习报告：按交卷快照读取本节测评 AI 点评')
    const snapshot = await ctx.storage(SNAPSHOT_KEY)
    if (!snapshot?.id || !Array.isArray(snapshot?.questions)) {
      throw new E2eDataError(
        `本地没有本次练习快照（${SNAPSHOT_KEY}），练习报告页的 AI 点评只能由真实交卷流程触发`
      )
    }
    const url =
      `${ROUTES.learnReport}?scope=attempt&attemptId=${encodeURIComponent(snapshot.id)}` +
      `&title=${encodeURIComponent(snapshot.title ?? '')}&total=${snapshot.total ?? 0}` +
      `&correct=${snapshot.correct ?? 0}&answered=${snapshot.answered ?? 0}` +
      `&courseCode=${encodeURIComponent(snapshot.courseCode ?? courseCode)}`
    await ctx.open(url)
    await readAiCard({
      label: '练习报告',
      needle: EXERCISE_REPORT_AI,
      method: 'POST',
      content: LEARN_REPORT_AI_CONTENT,
      error: LEARN_REPORT_AI_ERROR,
      blank: (data) => data?.summary
    })
    await ctx.shot('learn-report-ai')
  }
}
