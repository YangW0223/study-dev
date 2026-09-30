/** 错题订正的同题对账。只用业务标识，不依赖 DOM 文案或列表条数。 */
export function reconcileCorrection({ question, before, after, submitted, autoRemove }) {
  const errors = []
  const questionId = String(question?.questionId ?? '')
  const doQuestionId = String(submitted?.doQuestionId ?? '')
  if (!questionId || !doQuestionId) errors.push('题目或订正记录缺少业务 id')
  if (!Array.isArray(before?.questions) || !Array.isArray(after?.questions)) {
    errors.push('错题本响应缺少 questions 数组')
    return errors
  }
  const source = before.questions.find((row) => String(row.doQuestionId) === doQuestionId)
  if (!source || String(source.questionId) !== questionId) {
    errors.push('订正 doQuestionId 与本次取到的题目不匹配')
  }
  if (submitted?.correctionResult !== 'success') errors.push('本次定向答对却未提交 success')
  if (String(submitted?.correctionAnswer ?? '') !== String(question?.questionAnswer ?? '')) {
    errors.push('订正答案与本题正确答案不一致')
  }
  if (typeof autoRemove !== 'boolean') errors.push('无法确认错题自动移除设置')
  const remaining = after.questions.filter((row) => String(row.doQuestionId) === doQuestionId)
  if (autoRemove === true && remaining.length !== 0) errors.push('订正正确后该错题记录仍在列表中')
  if (autoRemove === false && (remaining.length !== 1 || remaining[0].corrected !== true)) {
    errors.push('关闭自动移除时该错题记录应保留且标记 corrected=true')
  }
  // 本次只订正一条记录，别把误移除其他错题当成同题验证通过。
  const untouched = before.questions.filter((row) => String(row.doQuestionId) !== doQuestionId)
  if (
    untouched.some(
      (row) =>
        !after.questions.some(
          (next) =>
            String(next.doQuestionId) === String(row.doQuestionId) &&
            String(next.questionId) === String(row.questionId)
        )
    )
  )
    errors.push('本次订正误移除了其他错题记录')
  return errors
}
