import { afterEach, describe, expect, it, vi } from 'vitest'
import { installObservation } from '../../../scripts/e2e/observe.mjs'

type Rule = string | { needle: string; pick: string[]; itemPick?: Record<string, string[]> }
interface RequestOptions {
  complete?: (res: unknown) => void
}
const host = globalThis as unknown as {
  wx?: { request: (opts: RequestOptions & { url: string; method: string }) => unknown }
  __e2e?: { responseAllow: Rule[]; responses: { body: string }[] }
}
// eslint-disable-next-line no-new-func
const revive = (fn: Function) => new Function(`return (${fn.toString()})`)()

afterEach(() => {
  delete host.wx
  delete host.__e2e
})

function capture(body: unknown, rule: Rule | null) {
  host.wx = {
    request: vi.fn((opts: RequestOptions) => {
      opts.complete?.({ statusCode: 200, data: body, errMsg: 'request:ok' })
    })
  }
  revive(installObservation)()
  host.__e2e!.responseAllow = rule ? [rule] : []
  host.wx.request({ url: '/student/error_book?courseCode=math', method: 'GET' })
  return host.__e2e!.responses
}

describe('响应字段投影：先缩小业务列表，再沿用留存上限', () => {
  it('未放行不留响应；原字符串白名单仍保留原响应', () => {
    expect(capture({ code: 0, data: { questions: [] } }, null)).toEqual([])
    delete host.__e2e
    const body = { code: 0, data: { questions: [], extra: 'kept' } }
    expect(JSON.parse(capture(body, 'error_book')[0].body)).toEqual(body)
  })
  it('大题干先投影为业务 id，仍能完整解析同题状态且不改调用方响应', () => {
    const body = {
      code: 0,
      msg: 'ok',
      data: {
        questions: [
          {
            questionId: 'q-1',
            doQuestionId: 'r-1',
            corrected: false,
            questionContent: 'x'.repeat(16000)
          }
        ],
        unrelated: 'omit'
      }
    }
    const captured = capture(body, {
      needle: 'error_book',
      pick: ['questions'],
      itemPick: { questions: ['questionId', 'doQuestionId', 'corrected'] }
    })
    expect(JSON.parse(captured[0].body)).toEqual({
      code: 0,
      msg: 'ok',
      data: {
        questions: [{ questionId: 'q-1', doQuestionId: 'r-1', corrected: false }]
      }
    })
    expect(body.data.questions[0].questionContent).toHaveLength(16000)
    expect(body.data.unrelated).toBe('omit')
  })
  it('统一响应的根 data 是数组时逐题投影，并保留失败业务码', () => {
    const body = {
      code: 1,
      msg: 'failed',
      data: [{ questionId: 'q', questionAnswer: 'B', big: 'omit' }]
    }
    const captured = capture(body, { needle: 'error_book', pick: ['questionId', 'questionAnswer'] })
    expect(JSON.parse(captured[0].body)).toEqual({
      code: 1,
      msg: 'failed',
      data: [{ questionId: 'q', questionAnswer: 'B' }]
    })
  })
  it('不放大 12000 字符留存上限', () => {
    const captured = capture(
      { code: 0, data: { large: 'x'.repeat(16000) } },
      {
        needle: 'error_book',
        pick: ['large']
      }
    )
    expect(captured[0].body).toHaveLength(12001)
    expect(captured[0].body.endsWith('…')).toBe(true)
    expect(() => JSON.parse(captured[0].body)).toThrow()
  })
  it('结构损坏与字符串响应保持原值，让调用方报缺口', () => {
    const rule = { needle: 'error_book', pick: ['questions'] }
    expect(JSON.parse(capture({ code: 0, data: null }, rule)[0].body).data).toBeNull()
    delete host.__e2e
    expect(capture('not-json', rule)[0].body).toBe('not-json')
  })
})
