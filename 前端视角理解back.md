# 从前端视角理解 `back`

这份说明是给前端视角学习 `back/` 用的。`back/` 不是一个“页面集合”，而是一个**菜单驱动、权限驱动、接口驱动**的后台管理系统。你可以把它理解成：

- 前端负责界面、交互、表单、表格、上传、图表
- 后端负责业务数据、权限、菜单树、文件、字典、学生、课程、题库

`back` 的关键不是“有哪些 Vue 页面”，而是“页面是怎么被后端菜单挂出来的、权限怎么控制、请求怎么统一、业务模块怎么分层”。

## 先记住这条主线

`登录 -> 拉当前用户信息 -> 拉菜单树 -> 动态挂路由 -> 渲染布局 -> 进入业务页面`

只要你把这条链路吃透，`back` 的大部分页面就能串起来。

## 1. `back` 在前端眼里是什么

- 它是管理后台，不是 C 端业务页。
- 它没有 mock 为主的开发方式，几乎都直接调后端接口。
- 它的页面大多是“列表 + 查询 + 表单 + 弹窗 + 上传 + 权限按钮”的组合。
- 它的导航不是写死的，而是后端菜单树下发后动态生成。

## 2. 前端学习 `back` 的最佳切法

先按“前端看到的东西”拆，而不是按 Java 包名拆。

1. **登录和壳子**
1. **路由和菜单**
1. **通用基础能力**
1. **系统管理**
1. **课程内容管理**
1. **学生和题库管理**
1. **高级交互组件**

## 3. 页面入口和学习重点

| 入口 | 典型页面 | 你先看什么 | 学习重点 |
| --- | --- | --- | --- |
| 登录 | `[登录页](/Users/yang/Desktop/Projects/emab/back/src/views/login/index.vue)` | 登录表单、验证码弹窗、成功后的跳转 | 看懂 token 是怎么拿的、菜单是怎么加载的 |
| 首页壳子 | `[Home](/Users/yang/Desktop/Projects/emab/back/src/views/home/index.vue)`、`layout/` | 布局、侧边栏、顶部栏、标签页 | 看懂整个后台“壳”是怎么搭起来的 |
| 系统管理 | `[用户管理](/Users/yang/Desktop/Projects/emab/back/src/views/admin/user/index.vue)`、`[角色管理](/Users/yang/Desktop/Projects/emab/back/src/views/admin/role/index.vue)`、`[菜单管理](/Users/yang/Desktop/Projects/emab/back/src/views/admin/menu/index.vue)` | 列表、权限按钮、弹窗表单 | 看懂权限控制和菜单树 |
| 学生管理 | `[学生管理](/Users/yang/Desktop/Projects/emab/back/src/views/student/index.vue)` | 分页、批量设置考试日期、详情弹窗 | 看懂后台如何维护 C 端用户数据 |
| 课程内容 | `[内容管理](/Users/yang/Desktop/Projects/emab/back/src/views/course/content/index.vue)`、`[课程表单](/Users/yang/Desktop/Projects/emab/back/src/views/course/knowledge/form.vue)` | 查询、发布、上传、图表生成 | 看懂课程运营数据怎么维护 |
| 视频管理 | `[视频管理](/Users/yang/Desktop/Projects/emab/back/src/views/course/video/index.vue)` | 分片上传、知识点选择、发布状态 | 看懂大文件上传和关联关系 |
| 系统配置 | `system/` 下的字典、文件、参数、消息 | 字典缓存、文件上传、配置树 | 看懂公共基础能力怎么复用 |

## 4. 路由和菜单是核心

`back` 最像一个“后端下发菜单树 + 前端动态路由渲染器”。

### 4.1 路由怎么来的

- 静态路由只放登录页、404、401 这类基础页
- 业务路由由后端菜单树下发
- 前端拿到菜单树后，把 `path` 和 `component` 转成真实的 Vue 组件
- 最后把路由塞进 `vue-router`

### 4.2 你要看的几个关键文件

| 文件 | 作用 |
| --- | --- |
| `[router/index.ts](/Users/yang/Desktop/Projects/emab/back/src/router/index.ts)` | 基础路由、路由守卫、登录拦截 |
| `[router/back-end.ts](/Users/yang/Desktop/Projects/emab/back/src/router/back-end.ts)` | 后端菜单树转前端路由 |
| `[router/route.ts](/Users/yang/Desktop/Projects/emab/back/src/router/route.ts)` | 静态路由定义 |
| `[stores/routes.ts](/Users/yang/Desktop/Projects/emab/back/src/stores/routes.ts)` | 动态路由缓存 |

### 4.3 这一套的前端理解

- 菜单不是写死的，是后端配置出来的
- 页面权限不是纯前端判断，是后端菜单 + 前端指令一起控制
- 你在页面里看到的很多按钮，不是“能不能点”，而是“有没有权限渲染出来”

## 5. 请求层怎么理解

`back` 的所有业务请求几乎都走同一个 axios 实例。

### 5.1 你要先看这一个文件

| 文件 | 作用 |
| --- | --- |
| `[utils/request.ts](/Users/yang/Desktop/Projects/emab/back/src/utils/request.ts)` | 统一请求、统一 token、统一错误处理 |

### 5.2 这层做了什么

- 自动带 `Authorization: Bearer <token>`
- 响应里 `code === 1` 时直接走业务异常
- `401` 时提示重新登录
- 支持请求参数序列化
- 支持加密请求体

### 5.3 前端学习时的重点

- 登录成功后，token 存在 `Session` 里
- 你不需要每个接口手动写 token
- 接口失败时，不要先怀疑页面，多半先看请求层和后端返回体

## 6. 登录链路怎么理解

登录页是理解 `back` 的第一关，因为它把“请求层、token、用户信息、动态路由”全串起来了。

### 6.1 流程

1. 用户输入账号密码
1. 通过 `/sys_user/username_login` 登录
1. 拿到 token，写入 `Session`
1. 再请求 `/sys_user/current_info`
1. 拉后端菜单树
1. 初始化动态路由
1. 跳转到首页

### 6.2 对应代码

- 登录 API: `[api/login/index.ts](/Users/yang/Desktop/Projects/emab/back/src/api/login/index.ts)`
- 登录页: `[views/login/index.vue](/Users/yang/Desktop/Projects/emab/back/src/views/login/index.vue)`
- 用户信息 store: `[stores/user-info.ts](/Users/yang/Desktop/Projects/emab/back/src/stores/user-info.ts)`

### 6.3 你要盯住的点

- 登录成功后为什么还要拉一次 `current_info`
- 登录后为什么页面不是直接跳首页，而是先初始化动态路由
- 为什么后台用户看见的菜单会不同

## 7. 常见业务模块怎么读

### 7.1 系统管理

| 模块 | 典型 API | 页面表现 | 重点 |
| --- | --- | --- | --- |
| 用户管理 | `/sys_user/page`、`/sys_user/{id}`、`/sys_user/reset_pwd/{id}`、`/sys_user/pwd/` | 列表、编辑、重置密码、导入导出 | 学会看权限按钮 `v-auth` |
| 角色管理 | `/sys_role/**` | 角色列表、权限配置 | 理解角色和菜单权限的关系 |
| 菜单管理 | `/sys_menu/**`、`/sys_menu/user_tree` | 菜单树、按钮权限 | 理解路由来源 |
| 字典管理 | `/sys_dict/**`、`/sys_dict_item/**` | 字典列表、字典项 | 学会用字典驱动表单和标签 |
| 文件管理 | `/sys_file/**` | 文件列表、上传、删除、URL 映射 | 理解文件是怎么被复用的 |
| 参数/配置 | `/sys_param/**`、`/sys_config_nav/**` | 配置表单、树形配置 | 理解“配置数据”不是写死在前端 |
| 消息/通知 | `/sys_msg/**`、`/sys_msg_template/**` | 消息中心、模板 | 看懂后台通知能力 |

### 7.2 学生管理

| 模块 | 典型 API | 页面表现 | 重点 |
| --- | --- | --- | --- |
| 学生列表 | `/student/page`、`/student/{id}` | 分页表格、头像、昵称、知识水平、考试日期 | 看懂 C 端学员是如何在后台被维护的 |
| 有效期设置 | `/student/access_validity_period` | 弹窗或批量操作 | 理解“后端控制访问窗口”的方式 |
| 考试日期 | `/student/exam_date` | 批量设置考试日期 | 理解业务字段怎么服务前端统计 |

### 7.3 课程与内容

| 模块 | 典型 API | 页面表现 | 重点 |
| --- | --- | --- | --- |
| 内容管理 | `/content/page`、`/content/{id}`、`/content/publish` | 表格、发布按钮、封面图、表单弹窗 | 学会内容类型、展示端、发布状态这套模型 |
| 课程管理 | `/course/**`、`/course/navs`、`/course/select` | 课程列表、课程表单、课程图标/封面/Banner | 学会课程运营字段如何驱动首页和小程序 |
| 知识管理 | `/knowledge/tree/**`、`/knowledge/graph`、`/knowledge/select/**` | 知识树、图谱、选择器 | 理解知识结构和课程的关系 |
| 视频管理 | `/video/page`、`/video/upload/init`、`/video/upload/complete`、`/video/publish` | 视频上传页、知识点关联、发布状态 | 看懂大文件上传和 SSE 进度 |
| 题库管理 | `/question/page`、`/question/{id}`、`/question/publish`、`/specialty_question/names`、`/real_question/years` | 题目列表、题目编辑、专项/真题筛选 | 理解题库和知识点、专项、真题的关系 |

## 8. 前端常见开发模式

### 8.1 列表页

你会经常看到这套组合：

- `useTable` 管理分页、查询、表格样式
- `getXXXPage` 作为分页接口
- `useDict` 提供字典标签
- `v-auth` 控制按钮显示
- `right-toolbar` 提供查询和刷新

### 8.2 表单弹窗

常见特征：

- `el-dialog` 包表单
- `openDialog(id)` 打开编辑态
- `getXXXInfo(id)` 回填数据
- `saveXXXInfo` / `updateXXXInfo` 提交
- `upload-image` / `upload-video` 处理文件

### 8.3 树形选择

常见于课程、知识点、菜单、配置导航：

- `el-tree-select`
- `getKnowledgeTree`
- `getSysMenuTree`
- `getSysConfigNavTree`

### 8.4 权限按钮

常见方式：

- `v-auth="'xxx'"` 控制单个权限
- `v-auths`、`v-auth-all` 控制多个权限
- 按钮是否显示，取决于当前用户 `permissions`

## 9. 复杂交互怎么读

### 9.1 课程 Banner 自动生成

这是一个很适合前端理解“页面 + 图形 + 上传”的例子。

- 入口在课程表单 `[views/course/knowledge/form.vue](/Users/yang/Desktop/Projects/emab/back/src/views/course/knowledge/form.vue)`
- 逻辑在 `[views/course/knowledge/graph-banner.ts](/Users/yang/Desktop/Projects/emab/back/src/views/course/knowledge/graph-banner.ts)`
- 数据来源是 `[api/course/knowledge.ts](/Users/yang/Desktop/Projects/emab/back/src/api/course/knowledge.ts)` 的知识图谱接口
- 最终结果上传到 `/sys_file/upload`

你可以把它理解成：

> “前端用知识图谱数据生成一张运营图，再把图片交回文件服务”

### 9.2 视频上传

视频页的前端重点不是“表格”，而是：

- 先选课程
- 再从课程拿知识树
- 再选知识点
- 再做分片上传
- 再做上传完成回调
- 再发布视频

这是典型的“强关联表单 + 大文件上传”场景。

### 9.3 字典驱动表单

`back` 很多下拉框不是写死选项，而是来自字典。

- `useDict("content_type")`
- `useDict("publish_status")`
- `useDict("display_end")`
- `useDict("course_status")`

这意味着：

- 前端页面和后端字典绑定很紧
- 改字典值时，要同时看页面、接口和缓存

## 10. 推荐学习顺序

1. 先看登录页、请求层、用户信息 store
1. 再看 router、动态菜单、权限指令
1. 再看学生管理、用户管理、角色管理
1. 再看内容管理、课程管理、知识管理
1. 然后看视频上传、题库管理、文件管理
1. 最后看图谱生成、Banner 生成、复杂联动

## 11. 你学习 `back` 时最该记住的事

- `back` 是菜单驱动的，不是硬编码路由驱动的
- `back` 是权限驱动的，不是所有按钮都该显示
- `back` 是接口驱动的，不是纯本地状态驱动的
- `back` 的很多页面本质上都是“表格 + 表单 + 上传 + 权限 + 字典”的组合
- `back` 的复杂度不在页面样式，而在页面和后端数据模型的耦合

## 12. 一句话总结

如果只用一句话理解 `back`：

> 它是一个由后端菜单、权限和接口共同驱动的管理后台，前端的核心任务是把这些能力稳定地呈现成可用的业务页面。

所以前端学习 `back` 的方式，不是先背 API，而是先把“登录、动态路由、权限、字典、表格、表单、上传”这条链路看懂，再按业务模块往下拆。
