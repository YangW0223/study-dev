# 公共列表筛选组件封装

2026-10-27，关联 `back/UI优化TODO.md` 第 3 项的用户封装要求。状态：已实现并验证，待用户页面验收。

`back/src/components/list-filter/index.vue` 统一处理容器测宽、动态列数、首行折叠、隐藏已填数量、操作入口与移动端隐藏；纯布局及值判断位于同目录 `layout.ts`。题库页已接入，移除了页面中的重复实现，其他列表尚待逐页接入。自动生成的 `components.d.ts` 已增加组件类型，未手工编辑。

接入时传入 `model` 和有序 `fields`（`key`、`label`），每个字段的控件放进同名插槽；页面响应 `query`／`reset` 并保留接口、权限和业务清理逻辑。组件 ref 提供 `resetFields`、`validate`、`validateField`、`clearValidate`，`rules` 可传入。支持自定义 `minWidth`、`columnGap`、操作文案、`actions` 插槽及可选 `v-model:expanded`。

字段默认按 `key` 注册表单，`prop` 可覆盖，`false` 用于外部复合值；响应式 `active` 可覆盖非空判断。空多选／空范围不计数，非空数组控件计一项，`0`／`false` 有效；“全部”默认值或独立日期 ref 由页面提供 active 判断并在 reset 时清理。具体规范及接入示例见 `back/AGENTS.md` 与 `src/views/course/question/index.vue`。

## 验证结果

- Node v24.19.0 的 `pnpm run check` 通过：18 个文件／126 条测试，见 `check-summary.txt`。
- 公共组件 6 条契约测试使用真实组件、插槽和 Element Plus 表单，控制 ResizeObserver 测量边界：首行折叠、输入保留与重置、数组／范围／0／false／active 计数、键盘事件不重复查询、同页多实例 ID、规则与 validate 转发。另有公共布局 13 条边界及自定义宽度／间距测试。
- 受控 Chrome／隔离 Vite 浏览器 24 个节点通过，核对 7 次查询请求，脚本错误与业务写请求均为 0，见 `result.json`。覆盖题库在 2048／1440／1280／700／360／3000px 的收起和展开、侧栏切换、搜索区显隐、完整查询参数、重置及计数。
- 人工查看 1440px 及 360px 收起截图，确认接入公共组件后的布局一致；其他宽度、展开和深色截图已归档。

本轮不改业务规则、接口、后端或构建配置，未额外构建；受控夹具不代表真实题库和权限回归。重跑 `check.mjs` 需要 Node 24、本机脚本指定的 back／Playwright／Chrome 路径，端口 8893 空闲。

## 用户验收

刷新题目管理，缩放窗口和折叠侧栏；收起仅显示可容纳的一行，展开列宽不变。填写隐藏条件后收起查询、重置，确认输入和计数正常；窄窗口下检查更多入口。用户明确通过前保持 TODO 未勾选。其他列表接入时还需分别验证其日期、多选、联动与重置，不能将题库验证直接当作其他页面验收。
