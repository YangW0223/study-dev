// 把一轮 --gate 的日志压成一行指标，便于看趋势；缺字段一律留空而不是猜 0。
import { readFileSync } from 'node:fs'

const file = process.argv[2]
const label = process.argv[3] || file
const text = readFileSync(file, 'utf8')
const grab = (re) => (re.exec(text) ?? [])[1]

// 注意：不能用 grab()，它只返回第一个捕获组；整条 exec 结果才带 1..5 组
const total = /合计 (\d+)：通过 (\d+)｜失败 (\d+)｜数据不足 (\d+)｜有缺口 (\d+) 个场景[^｜]*｜断言 (\d+) 条/.exec(text)
const revived = grab(/会话恢复 (\d+) 次/)
const evidence = grab(/证据缺口 (\d+) 处/)
const family = grab(/导航退化族：(\d+) 条降级记录/)
const attributed = (text.match(/归入导航族的回归失败：/g) ?? []).length
const unattributed = (text.match(/新增缺口：回归失败：/g) ?? []).length
const preGaps = (text.match(/新增缺口：前置\/校准缺口：/g) ?? []).length
const launchHang = /启动开发者工具自动化连接 超时/.test(text) ? 1 : 0
const verdict = text.includes('✓ 合并门禁通过') ? 'PASS' : text.includes('合并门禁未过') ? 'FAIL' : ''
const failedIds = [...text.matchAll(/新增缺口：回归失败：([^\s（]+)/g)].map((m) => m[1])

const row = {
  label,
  scenarios: total?.[1] ?? '',
  pass: total?.[2] ?? '',
  fail: total?.[3] ?? '',
  data: total?.[4] ?? '',
  gapScenarios: total?.[5] ?? '',
  assertions: total?.[6] ?? '',
  family,
  attributed,
  unattributed,
  preGaps,
  revived: revived ?? '',
  evidenceGaps: evidence ?? '',
  launchHang,
  verdict,
  failedIds: failedIds.join(' ')
}
console.log(JSON.stringify(row))
