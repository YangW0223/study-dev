# back 公式全选与选区删除（第 50 项，BF-112）

2026-10-28，真实 Chrome、实际富文本组件，所有 GET 为夹具、PUT 拦截模拟、外部请求中止。无真实业务写入。

原生 Cmd+A 修复前仅选原文字、漏 SVG，afterClear 仍有公式；原代码对完整选区也未接管。before 报告及定向单测 3 失败／2 通过保留。修复后原生 Cmd+A 的 selectionIncludesFormula=true，Backspace 后 clearProbe.formulaCount=0、html=<br>，必填校验不提交、再输入及失败重试正常。范围选区前后报告同样覆盖。原生浏览器工作流 12 个组合节点包括重复尺寸验证，不作为新增 12 项去重统计。

新增单测 10 条：Ctrl／Meta 全选、两个删除键、部分范围保留外内容、普通文字、原相邻删除、外部范围、输入法／修饰键。全量 check 27 文件／197 条通过，见 check.log。

browser.mjs 可独立运行，创建 Vite 8903 后自动清理；它的输出文件名为 formula-native-select-all.json。主宽抽屉 result.json 另含知识点弹层筛选取消返回，共 13 项通过。脚本不证明真实图片上传、真实保存重开、输入法或用户视觉验收，详细手册第 50 项待用户执行。
