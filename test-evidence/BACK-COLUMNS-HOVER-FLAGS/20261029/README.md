# 分栏退出布局后的悬停标记清理

2026-10-29；关联 UI 第 111 项与 BF-174（第110项的相邻边界）。页面请求使用受控夹具，未执行真实业务写入。

- `before.json`：退出分栏布局后，一级菜单和二级侧栏的悬停标记各复现残留一次。
- `after.json`：两项均通过；`extra.json` 覆盖切换经典／横向布局后返回，两个悬停标记均已清除。
- `production-basic.json` 与 `production.json`：不可变构建中对应的两项及两项跨布局检查全部通过。
- 截图记录一级菜单、二级侧栏退出布局时的页面状态。单测首次夹具失败记录在 `unit-fixture-first.log`；本轮 Node24 `pnpm run check` 见 `check.log`（62 个文件、397 条测试通过），构建见 `build.log`。

实现位于 `back/src/layout/component/columns-aside.vue` 与 `aside.vue`，各组件卸载时清除自己拥有的悬停标记，定时任务取消沿用第110项。最初单测替身缺少ES模块标识且二级悬停触发目标不正确，`unit-fixture-first.log`仅作夹具失败历史；有效原版复现依据为 `before.json` 的两项页面检查。

本轮未执行提交、推送或部署；核对时源代码已存在于 back 提交 `89f76cd`，不据此视为用户验收。实际账号的悬停与布局切换仍待回归。
