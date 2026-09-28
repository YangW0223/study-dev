# FIX-BF016 / 变异：back 请求层网络失败分支（**被杀**）

- 交付项：back BF-016 —— 网络层失败时拦截器二次 `TypeError` 顶掉原始错误
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 12:21–12:26 +0800
- 结论：**这条变异被新用例杀掉**（`Tests run 13 → 1 failed | 12 passed`）

## 输入身份

- 基线：`back` HEAD `c48bc70`（修复前）；交付提交 `1f23db7`（含本次两处改动 + 用例）。
  变异在交付版本的工作树上原地施加，施加前该文件与 `1f23db7` 无差异，恢复后 `cmp` 证字节一致
- 被变异文件 `src/utils/request.ts`，恢复后字节 SHA-256 `72c09a8c0320214d5d957eda4f69326cc3be4754d4e8f60433f78a5120798ef0`
- 用例文件 `tests/utils/request.spec.ts` SHA-256 `9dc8e922f13c77fae78b3a08f2272548d43d97fb760e9224fb8bbc4eb4fdcd98`
- 环境：macOS 26.7 arm64、Node v24.18.0、Vitest（`npx vitest run`）

## 三次运行（工作目录 `back/`）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线（全量） | `npx vitest run` | 0 / `Tests 21 passed (21)` | `logs/baseline-fullsuite.log` |
| 基线（本文件） | `npx vitest run tests/utils/request.spec.ts` | 0 / 13 条 | `logs/restored.log`（同命令同结果） |
| 变异后 | `npx vitest run tests/utils/request.spec.ts` | **1** / `Tests 1 failed \| 12 passed (13)` | `logs/mutant.log` |
| 恢复后 | 同上 + 全量 | 0 / 13 条；0 / 21 条 | `logs/restored.log` |

## 变异内容

把 `Promise.reject(error.response ? error.response.data : error)` 改回 `Promise.reject(error.response.data)`（`status` 那行保持已修复）

见 `mutation.patch`。施加后先 `grep` 证明改动真进了文件，再用 `cp` 回固定副本并 `cmp` 证字节一致。

## 预期并实际失败的用例

`back 请求层：响应侧 > 网络层失败（无 error.response）把原始网络错误透传给调用方`，
实际读数（`logs/mutant.log`）：

```text
AssertionError: expected TypeError: Cannot read properties of undefined (reading 'data') … to not be an instance of TypeError
```

其余 12 条照常绿 —— 说明这条变异只打到网络分支，没有连带影响 401/500/blob/加解密那些路径，
两条变异因此互不遮蔽（各自只红自己那一条）。

## 结论范围

- 只覆盖"拦截器不再二次抛错、原始错误能透传"这一层。调用方页面拿到 `ERR_NETWORK` 之后怎么提示，
  属各页面自己的分支，本批没测，也不在本条缺陷范围内。
- 共享工作树原地施加变异（与前几批同一已知偏差），每条变异后立即恢复并 `cmp`。
