// 把 nav-gap.jsonl 汇总成可审的计数器：按实测间隔分桶数「命中」，不看腿标签。
// 命中 = degradeCount>0 或 stuck=true（抛 E2eNavigationStuck 也算，读数在它之前已记完）。
// invalid（no-business-nav / session-not-recovered）与量不到 gapMsActual 的行一律剔除。
import { readFileSync } from 'node:fs'

const FILE = process.argv[2] || '.e2e-shots/nav-gap.jsonl'
const rows = readFileSync(FILE, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line))

const valid = rows.filter((r) => Number.isInteger(r.gapMsActual) && !r.invalid)
const dropped = rows.length - valid.length

const BUCKETS = [
  [0, 1000],
  [1000, 2000],
  [2000, 4000],
  [4000, 8000],
  [8000, 15000],
  [15000, Infinity]
]
const hits = (list) => list.filter((r) => r.degradeCount > 0 || r.stuck).length

console.log(`有效样本 ${valid.length} 条（剔除 ${dropped}）｜命中口径：degrade>0 或 stuck`)
for (const [lo, hi] of BUCKETS) {
  const leg = valid.filter((r) => r.gapMsActual >= lo && r.gapMsActual < hi)
  if (leg.length === 0) continue
  const h = hits(leg)
  const mean = Math.round(leg.reduce((t, r) => t + r.gapMsActual, 0) / leg.length)
  console.log(
    `间隔 [${lo}, ${hi === Infinity ? '∞' : hi}) ms：${leg.length} 次，命中 ${h}` +
      `（${((h / leg.length) * 100).toFixed(0)}%）｜实测均值 ${mean}ms` +
      `｜stuck ${leg.filter((r) => r.stuck).length}｜pushed ${leg.filter((r) => r.pushed).length}`
  )
}
const byLeg = [...new Set(valid.map((r) => r.leg))].sort((a, b) => a - b)
console.log('\n按腿标签（仅作对照，分组以 gapMsActual 为准）：')
for (const leg of byLeg) {
  const list = valid.filter((r) => r.leg === leg)
  console.log(`  leg=${leg}ms：${list.length} 次，命中 ${hits(list)}`)
}
const invalid = rows.filter((r) => r.invalid)
if (invalid.length) {
  console.log(`\n作废原因分布：${invalid.map((r) => r.invalid).join(', ')}`)
}
