# 导航反馈修复验证（2026-10-28）

状态：BF-100／101 已修复，代理验证通过，待用户视觉复核。源码为未提交工作区，后台 localhost:8888，macOS Chrome；独立夹具端口 8911，无真实业务写入。

## BF-100：二级菜单展开后上移

根因：40px 菜单项使用上下各 2px 外边距；Element Plus 展开动画期间设置 overflow:hidden，结束移除此设置后，子项外边距与父容器发生合并。对子菜单本身测量才可发现，先前只测一级标题的结论不充分。

修复：vertical.vue 中对内联子菜单设置 display:flow-root，动画前后均保留独立格式化上下文。

- 真实账号当前菜单三个目录、1440px 宽／900、650、500px 高、手风琴开关两态，共 18 次逐帧采样。修复前子菜单相对父标题的位移均为 -2px，修复后均为 0px；侧栏滚动变化为 0。逐帧原始数据保留在 sidebar-child-motion-before.json 与 sidebar-child-motion-after.json。
- 切换手风琴时，前一组关闭导致后续目录随文档排布移动仍单独记录在 rowDelta；relativeDelta 测量的是当前子菜单相对父标题的额外跳动，未把正常的整组排布变化混入修复结果。
- 真实组件的两层目录×手风琴开关×浅深色 8 项，加折叠后一级／嵌套悬浮菜单 1 项，共 9 项通过；见 sidebar-nested.json、sidebar-nested.mjs。
- 夹具扩展时曾遇到异步组件未就绪及 Vite 虚拟入口未刷新，重启独立夹具并等待菜单挂载后执行成功；未据此修改产品逻辑。

## BF-101：页签关闭按钮样式变化

根因：图标改原生按钮后，旧规则仍设 display:block，font:inherit 继承页签的 26px 行高，内部 14px 叉号实测向下偏移 3.5px。

修复：保留原生按钮、中文名称与关闭事件；三种风格的可见关闭按钮统一 inline-flex，动作行高为 1。图标仍为 14px，原圆形悬停反馈保留。

- 真实页签修复前后采样：图标相对按钮偏移从 3.5px 恢复为 0；见 tags-button-before.json、tags-button-after.json 及对应截图。
- 三种页签风格×浅深色、Enter／空格关闭共 7 项受控检查通过；宽高、水平／垂直居中、圆形悬停、无额外 outline、只关闭目标页签逐项检查。见 tags-close.json 与 tags-close.mjs，截图 tags-tags-style-*.png。
- 用户反馈截图归档为 tags-user-screenshot.png。

## 静态检查与已有单测

Node 24 pnpm run check 全部通过，25 文件／177 条；日志 navigation-check.log。未构建，未修改构建链路、后端、接口、权限或业务数据规则。真实业务写入为 0，用户手工视觉复核仍未执行。

其他待验证任务不因这两项通过而自动关闭，进度见 [自动验证进度](../../../../docs/back-UI优化验证/UI优化自动验证进度.md)。
