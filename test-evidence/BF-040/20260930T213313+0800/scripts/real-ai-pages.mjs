const REPORT = '/student/study_report_ai_advice'
const POINT = '/student/knowledge_point_ai_advice/55'

export const PHASE_ORDER = ['auth']
export const SCENARIOS = [{
  id: 'bf040-real-ai-pages',
  name: 'BF-040 真实报告与知识点 AI 卡片',
  phase: 'auth',
  async run(ctx) {
    await ctx.init({ allowResponses: [REPORT, POINT] })
    await ctx.observer.setRequestMocks([])
    for (const item of [
      { name: '学习报告', route: '/subpackages/user/pages/report/index', api: REPORT,
        content: '.report__advice-item', error: '.report__advice-retry',
        valid: (data) => Array.isArray(data?.advice) && data.advice.length > 0 },
      { name: '知识点', route: '/subpackages/learn/pages/point/index?id=55&courseCode=math', api: POINT,
        content: '.knowledge-point-ai-advice-card__content', error: '.knowledge-point-ai-advice-card__error',
        valid: (data) => typeof data?.summary === 'string' && data.summary.trim().length > 0 }
    ]) {
      await ctx.step(`${item.name}：读取真实 AI 响应并核对卡片`)
      await ctx.open(item.route)
      await ctx.expect.element(item.content, { atLeast: 1, timeout: 65000, label: `${item.name} AI 内容已展示` })
      const response = await ctx.response(item.api)
      const request = await ctx.lastRequestRecord({ method: 'GET', needle: item.api })
      await ctx.expect.ok(request?.statusCode === 200, `${item.name} AI 请求 HTTP 200`)
      await ctx.expect.ok(request?.mocked !== true, `${item.name} AI 响应来自真实后端`)
      await ctx.expect.ok(response?.code === 0 && response?.data?.aiGenerated === true, `${item.name} AI 响应成功且标记真实生成`)
      await ctx.expect.ok(item.valid(response?.data), `${item.name} AI 响应内容非空`)
      await ctx.expect.equal(await ctx.count(item.error), 0, `${item.name} 不显示 AI 失败态`)
      await ctx.shot(item.name === '学习报告' ? 'report' : 'point')
      await ctx.step(`${item.name}：HTTP 200，code=0，非 mock，AI 卡片可见`)
    }
  }
}]
