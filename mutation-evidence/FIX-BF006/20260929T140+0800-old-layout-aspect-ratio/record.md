# FIX-BF006 / 变异：把卡片改回固定比例 + 通知绝对贴底（**被杀**）

- 交付项：weapp/study-dev BF-006 —— 学习路径卡片的长通知向上遮挡路径节点。本变异等于"2026-09-10 那次修复没做过"。
- 证据用途：实际交付的反向对照（页面级，几何读数）
- 执行者、时间及时区：Qoder agent，2026-09-29 13:5x–14:0x +0800
- 身份与环境：见 `../README.md`；被变异文件
  `src/subpackages/learn/pages/detail/components/LearningPathCard/index.scss`

## 变异内容

见 `mutation.patch`，两处：

1. `.learning-path-card` 加回 `aspect-ratio: 656 / 394;`
2. `&__notice` 由 `position: relative` 改回 `position: absolute; bottom: 13px; left: 20px; right: 20px;`

## 三次运行

| 阶段 | 命令（工作目录 `weapp/`） | 结果 | 日志 |
| --- | --- | --- | --- |
| 基线/恢复态 | `STUDENT_MOBILE=… pnpm e2e -- --only=17 --probe=probes/bf006-notice-card-height.mjs` | 0 / **12 条通过** | `logs/restored.log` |
| 变异后 | 同上 | **1** / 5 条过后红在 ①（fail-fast，后续未跑到） | `logs/mutant.log` |

读数（逐字）：

```text
①：卡片高度已把通知块算进文档流（卡片 214.40625 vs 路径图 187 + 通知 52）—— 旧写法里卡片是固定比例，这条会红
```

`214.40625` 是 656/394 比例算出的卡片高度，与正文长短无关；交付版实测 239（短）→ 254（长）。

## 送达验证

CSS 不参与常量折叠，判据落在产物上：变异后 5s `grep -rq "aspect-ratio" ../weapp-dist/**/*.wxss` 命中
（`../weapp-dist/subpackages/learn/pages/detail/index.wxss`），恢复后 5s 消失。
这一步是 `FIX-BF004` 那轮定的口径 —— 先证明改动进了产物，否则绿无效。

## 偏差

变异施加在共享工作树原地（同 `FIX-BF026`/`FIX-BF032`/`FIX-BF004`/`FIX-BF025`），恢复判据三重：
`cmp` 无输出 + 散列一致 + `git status` 里该 scss 不再出现。探针文件在实验期间保持未跟踪，未受影响。
