import { describe, expect, it, vi } from 'vitest'
import { expectSingleModuleReport } from '../../../scripts/e2e/module-report.mjs'

vi.mock('../../../scripts/e2e/context.mjs', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sleep: vi.fn(async () => {})
}))

function fixture(count: number) {
  const ctx = {
    expect: {
      path: vi.fn(async () => {}),
      equal: vi.fn(async (actual: unknown, expected: unknown) => {
        expect(actual).toBe(expected)
      })
    },
    requests: vi.fn(async () => [
      ...Array.from({ length: count }, () => ({ method: 'POST', url: '/do_question_result' })),
      { method: 'POST', url: '/do_question_result/ai_advice' },
      { method: 'GET', url: '/do_question_result' }
    ]),
    tapIfPresent: vi.fn(async () => {
      throw new Error('练习按钮已随自动报告导航销毁')
    })
  }
  return ctx
}

describe('组末自动进入本次报告的验收', () => {
  it('提交已经落账但导航仍在完成时，等报告再核对，绝不补点正在销毁的练习按钮', async () => {
    const ctx = fixture(3)
    let arrived!: () => void
    ctx.expect.path.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          arrived = resolve
        })
    )
    const result = expectSingleModuleReport(ctx, { summaryBefore: 2, label: '只点一次进报告' })
    await Promise.resolve()
    expect(ctx.requests).not.toHaveBeenCalled()
    arrived()
    await expect(result).resolves.toBeUndefined()
    expect(ctx.tapIfPresent).not.toHaveBeenCalled()
    expect(ctx.expect.path).toHaveBeenCalledWith('learn/pages/report', { label: '只点一次进报告' })
    expect(ctx.expect.equal).toHaveBeenCalledWith(3, 3, '进入本次报告后只提交一次汇总')
  })

  it('汇总提交成功但没有自动落报告仍然失败，不能用第二次点击把产品退化补好', async () => {
    const ctx = fixture(1)
    ctx.expect.path.mockRejectedValueOnce(new Error('报告未到达'))
    await expect(
      expectSingleModuleReport(ctx, { summaryBefore: 0, label: '只点一次进报告' })
    ).rejects.toThrow('报告未到达')
    expect(ctx.tapIfPresent).not.toHaveBeenCalled()
    expect(ctx.expect.equal).not.toHaveBeenCalled()
  })

  it('自动落报告后仍发现第二份汇总必须失败，AI 请求不计入汇总数', async () => {
    const ctx = fixture(2)
    await expect(
      expectSingleModuleReport(ctx, { summaryBefore: 0, label: '只点一次进报告' })
    ).rejects.toThrow()
    expect(ctx.expect.equal).toHaveBeenCalledWith(2, 1, '进入本次报告后只提交一次汇总')
  })
})
