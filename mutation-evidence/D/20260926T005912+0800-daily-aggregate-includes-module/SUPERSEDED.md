# 本目录已被 20260926T095952+0800-daily-aggregate-includes-module 取代

夹具 v1 把未答题按「计入汇总、算 error」构造（6 题 / 3 对 / 50% / 红），而模块练习页面实际传的是
`unansweredAsError={false}`（`weapp/src/subpackages/learn/pages/exercise/index.tsx:313`），
`buildQuestionResults`（`src/utils/exerciseResult.ts:30-49`）在该口径下不为未答产出条目 ——
未答既不进汇总也不进单题记录。所以这里的 expected 与红点都对不上今天的业务，
属**测试夹具与业务不一致**，不是产品缺陷（归因更正见 bugfix.md BF-020）。

保留原因：这是当时的真实运行记录，不删也不改写；结论一律以 20260926T095952+0800 那批为准。
另：本批缺 `start-cmp.txt`（副本起始字节与工作树相同的逐字节证据），新批次已补。
