import { sleep } from './context.mjs'

/** 组末已提交后只等自动落报告；再次点击旧练习按钮会与页面销毁发生竞态。 */
export async function expectSingleModuleReport(ctx, { summaryBefore, label }) {
  await ctx.expect.path('learn/pages/report', { label })
  await sleep(1500)
  const summaries = (await ctx.requests()).filter(
    (item) => item.method === 'POST' && item.url === '/do_question_result'
  )
  await ctx.expect.equal(summaries.length, summaryBefore + 1, '进入本次报告后只提交一次汇总')
}
