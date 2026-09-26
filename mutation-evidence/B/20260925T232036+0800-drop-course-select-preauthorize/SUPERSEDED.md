# 本目录已被 20260926T102528+0800-drop-course-select-preauthorize 取代

两处在旧归档里不成立：

1. **用例数**：当时 5 条，方案点名的"错误签名 token"场景没有进入（评审第 4 点）。补到 7 条后同一变异重跑，
   红点仍在 `studentTokenOnAdminEndpointIsForbidden`，但"5 条全绿"不能再当 B 的验收数字用。
2. **恢复阶段**：`record.md` 第 19 行写的是"恢复字节、与基线同一实现"，**没有恢复后重新运行的通过报告**，
   `logs/` 里也只有 `baseline.log` 与 `mutant.log`。新目录补了 `logs/restored.log`（7/0/0）与 `start-cmp.txt`。

旧日志是当时的真实运行记录，不删也不改写；B 的结论一律以 20260926T1025xx 那三条为准。
