# FIX-BF006 反向对照批次

- 缺陷：`study-dev/bugfix.md` 的 **BF-006** —— 课程详情「学习路径」卡片里，AI 通知正文变长时**向上扩展并遮挡路径节点副标题**。
  成因：`.learning-path-card` 固定 `aspect-ratio: 656 / 394`，`&__notice` 是 `position: absolute; bottom: 13px` ——
  卡片高度与内容无关，正文越长越往上盖。2026-09-10 的修复加了独立路径图容器 `__diagram`，通知回到正常文档流。
- 本批补的是它一直缺的**页面回归 + 反向对照**（此前只有 `pnpm test`/`build:weapp`）。

## 判据为什么是"高度"而不是"坐标"

本机 IDE 下 `SelectorQuery.fields` 只返回 `size`（`text`/`rect` 一律不返回，见 `weapp/AGENTS.md`），
拿不到 `top/bottom`，所以"上下交叠"无法直接比 y 值。但**缺陷本身在高度上留了指纹**：
固定比例时卡片不会因为正文变长而撑高，修好后会 —— 长短两档对比即可判定，也正好给反向对照留了靶子。

## 探针与读数（2026-09-29，微信开发者工具模拟环境）

`../weapp/scripts/e2e/probes/bf006-notice-card-height.mjs`（一次性外挂，不进常规回归）：
`STUDENT_MOBILE=… pnpm e2e -- --only=17 --probe=probes/bf006-notice-card-height.mjs`

- 恢复态（= 交付版）：**通过 12 条、13.6s**，判定行
  `短 h=239/通知 h=52｜长 h=254/通知 h=67｜路径图 h 两次=187/187｜节点 5/5｜异常 0`（日志 `2026…/logs/restored.log`）
- 变异 `20260929T140+0800-old-layout-aspect-ratio/`：把 scss 改回旧形状
  （卡片加 `aspect-ratio: 656 / 394`；`__notice` 改 `position: absolute; bottom: 13px; left/right: 20px`）
  → **被杀**，红在 ①（fail-fast，后面的没跑到）：
  `①：卡片高度已把通知块算进文档流（卡片 214.40625 vs 路径图 187 + 通知 52）`
  —— `214.4` 正是固定比例算出来的高度，与正文长短无关，就是用户截图里那个"通知盖住副标题"的形状。
- 送达验证：CSS 不会被折叠，直接 `grep -rq "aspect-ratio" ../weapp-dist/**/*.wxss` —— 变异后 5s 命中、
  恢复后 5s 消失（`BF-004` 那轮定的口径：先证明改动进了产物，再谈红绿）。

## 过程中撞出来的两条判据坑（都写进了 record 与 `weapp/doc/test-cases.md`）

1. **通知正文超过 80 字会被前端判无效**：`src/utils/learnPath.ts:63-66` 的 `resolveNotice` 里
   `body.length > 80` 直接返回 null ⇒ 组件落 `.learning-path-card__error`。第一版探针写了 126 字，
   量的其实一直是错误态。**长文案必须取 ≤80 字**（本批取正好 80），这条长度是判据的一部分。
2. **错误态那条固定文案「学习建议暂不可用」也带 `__notice-text` 类**，所以"通知文本节点存在"
   这种断言会空过。探针现在显式断 `.learning-path-card__error` 计数为 0，把"量的是成功态"钉住。
3. 顺带修正一个自己写错的期望：学习路径是 **5 档节点**（知识点/模块/专项/模拟题/真题），不是 4。

## 身份与环境

- 仓库 `weapp` HEAD `583725f`；被变异文件 `src/subpackages/learn/pages/detail/components/LearningPathCard/index.scss`
  与探针文件的 SHA-256 见 `sha256.txt`；变异施加在共享工作树原地，恢复判据是 `cmp` + 散列 +
  `git status` 里该文件不再出现（`FIX-BF004` 记过用旧快照恢复会抹掉后续改动的坑，这次每条都查了）。
- 载体场景 17（只读自检），全程 mock `GET /student/study_stage/{courseCode}` 与
  `GET /student/study_stage_notice/{courseCode}`，**不依赖 AI 接口、不花额度、不写共享库**；
  带路径参数的接口 mock 要用 `pathPrefix`。

## 结论范围

页面级证据 = 微信开发者工具模拟环境（几何读数 + 反向对照）。
**真机未验**，尤其是台账原列的"小屏机型上超长正文"那一格 —— 真机上 rpx 换算下同一套布局规则，
本轮没有设备可跑，所以 BF-006 记为「回归通过（模拟环境）；真机小屏未验」。
