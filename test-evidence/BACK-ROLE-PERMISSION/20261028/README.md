# 角色分配权限（2026-10-28，UI80／BF-142）

最终方案遵循用户补充要求：父级联动子级、部分子级选中时祖先半选；移除说明段落。所有浏览器 API 写入都被拦截，未修改真实角色或服务端权限。

- [完整检查](check.log)：Node 24.19.0，`pnpm run check`，46 文件／309 条通过；新增 14 条真实组件回归，覆盖联动、半选、搜索范围、禁用节点、保存参数、两种读取顺序、换角色与失败重试。
- [浏览器结果](after.json)：12 项通过，无运行时异常；[验证脚本](after.mjs)使用实际角色管理页面，最后一项验证其他调用方仍可独立勾选。
- [桌面](desktop-half.png)、[手机](mobile-half.png)、[深色](dark-half.png)：已目视检查，360／700／1440px 均未发生控件越界或确认按钮不可达。
- [旧版定向基线](unit-before.log)：最初 6 条公共树回归失败；旧组件和角色弹窗分别保留在 `query-tree.before.vue`、`permission.before.vue`。此基线验证旧批量操作问题，不等同于最终 14 条用例在旧版全部执行。
- `first-attempt/` 保留中间测试记录：独立方案被用户指定的联动方案替代；旧测试等待时机、Vitest 2 断言兼容和浏览器隐藏 input 点击已修正，最终以 check.log／after.json 为准。

修改位于 back 的 `src/components/query-tree/index.vue`、`src/views/admin/role/permission.vue`；测试位于 `tests/components/query-tree.spec.ts`、`tests/views/admin/role/permission.spec.ts`。知识点选择仍独立勾选，其他调用方默认批量操作整树。

保存将全选与半选祖先 ID 一起发给原 PUT 接口；读回剔除同时存在已选后代的父级默认全选键，防止重开后误授兄弟权限。搜索批量操作匹配节点及其子树，其他选择保留。旧数据只有父级 ID 时按新联动规则回显整个子树，打开不会自动保存。

真实专用角色保存、重新登录后的菜单及按钮权限待用户回归，BF-142 保持待回归，UI80 尚未勾选验收。未修改后端或小程序，未新增接口缺口，未提交。
