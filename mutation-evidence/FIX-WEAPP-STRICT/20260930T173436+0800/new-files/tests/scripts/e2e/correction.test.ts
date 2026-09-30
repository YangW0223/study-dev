import { describe, expect, it } from 'vitest'
import { reconcileCorrection } from '../../../scripts/e2e/correction.mjs'

const question = { questionId: 'q-target', questionAnswer: 'B' }
const target = { questionId: 'q-target', doQuestionId: 'record-target', corrected: false }
const other = { questionId: 'q-other', doQuestionId: 'record-other', corrected: false }
const input = () => ({
  question,
  before: { questions: [target, other] },
  after: { questions: [other] },
  submitted: { doQuestionId: 'record-target', correctionResult: 'success', correctionAnswer: 'B' },
  autoRemove: true
})

describe('reconcileCorrection 同题订正对账', () => {
  it('自动移除开启：仅移除本次订正的记录', () => {
    expect(reconcileCorrection(input())).toEqual([])
  })
  it('自动移除关闭：保留同一记录且标记已订正', () => {
    const value = input()
    value.autoRemove = false
    value.after.questions = [{ ...target, corrected: true }, other]
    expect(reconcileCorrection(value)).toEqual([])
  })
  it('误订正另一道题，即使它真的消失也必须报错', () => {
    const value = input()
    value.submitted.doQuestionId = other.doQuestionId
    value.after.questions = [target]
    expect(reconcileCorrection(value)).toContain('订正 doQuestionId 与本次取到的题目不匹配')
  })
  it('正确题仍留在自动移除列表，条数变化也不能冒充成功', () => {
    const value = input()
    value.after.questions = [target]
    expect(reconcileCorrection(value)).toContain('订正正确后该错题记录仍在列表中')
  })
  it('未开启自动移除时，丢记录和未更新标记都不能通过', () => {
    const value = input()
    value.autoRemove = false
    expect(reconcileCorrection(value)).toContain(
      '关闭自动移除时该错题记录应保留且标记 corrected=true'
    )
    value.after.questions = [target, other]
    expect(reconcileCorrection(value)).toContain(
      '关闭自动移除时该错题记录应保留且标记 corrected=true'
    )
  })
  it('重复题目有不同错题记录时，精确到本次 doQuestionId', () => {
    const value = input()
    const another = { ...target, doQuestionId: 'another-record' }
    value.before.questions.push(another)
    value.after.questions.push(another)
    expect(reconcileCorrection(value)).toEqual([])
  })
  it('成功结果与答案都必须对上，不接受错误订正', () => {
    const value = input()
    value.submitted.correctionResult = 'error'
    value.submitted.correctionAnswer = 'A'
    expect(reconcileCorrection(value)).toContain('本次定向答对却未提交 success')
    expect(reconcileCorrection(value)).toContain('订正答案与本题正确答案不一致')
  })
  it('不允许顺带移除其他错题', () => {
    const value = input()
    value.after.questions = []
    expect(reconcileCorrection(value)).toContain('本次订正误移除了其他错题记录')
  })
  it('缺少 id、列表或设置时不能形成通过结论', () => {
    const value = input()
    expect(reconcileCorrection({ ...value, submitted: null })).toContain(
      '题目或订正记录缺少业务 id'
    )
    expect(reconcileCorrection({ ...value, after: {} })).toContain('错题本响应缺少 questions 数组')
    expect(reconcileCorrection({ ...value, autoRemove: null })).toContain(
      '无法确认错题自动移除设置'
    )
  })
})
