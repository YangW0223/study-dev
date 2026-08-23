# 从前端视角理解 `study`

这份文档是给前端学习 `study/` 用的，不是给后端开发者看的实现说明。  
从前端视角看，`study` 不是一个“Java 工程”，而是一个**业务能力提供方**：

- `weapp/` 用它来支撑小程序首页、学习、练习、我的页
- `back/` 用它来支撑后台登录、菜单、系统配置、课程、内容、学生、题库、文件管理
- 前端本身不关心它内部怎么分包、怎么分层，前端关心的是：**接口是什么、数据怎么来、页面依赖什么、权限怎么控、联调怎么查问题**

如果你是前端，这份文档的目标只有一个：

> 让你在看到 `study` 的时候，能先想到“它给我哪些页面提供什么数据”，而不是先想到“它有哪些 Java 模块”。

## 1. `study` 在前端眼里是什么

你可以把 `study` 理解成四个中心：

- **接口契约中心**：前端页面不直接读数据库，只认 HTTP API
- **业务状态中心**：登录态、当前用户、课程进度、做题记录、错题本、学习报告都由它提供
- **内容分发中心**：首页内容、课程列表、banner、知识图谱、知识点、视频、题目都来自它
- **规则执行中心**：哪些课程可见、哪些内容可匿名访问、题目结果怎么统计、权限怎么判断，最终都由后端决定

前端写页面时，最容易犯的错误不是“页面写得不够好看”，而是：

- 以为接口只是数据传输，忽略了后端规则
- 以为列表页面只是表格，忽略了权限和状态流转
- 以为一个页面只对应一个接口，实际上往往是一串接口组合

## 2. `study` 的后端结构，前端要怎么理解

`study` 是 Maven 多模块，前端不需要背后端目录树，但需要知道它们分别在干什么：

| 模块 | 前端视角定位 |
| --- | --- |
| `study-api` | DTO、VO、枚举、统一返回结构、接口契约定义 |
| `study-biz` | 业务实现层，Controller、Service、Mapper、领域逻辑都在这里 |
| `study-common` | 公共能力层，鉴权、异常、MyBatis、工具类、AI 等复用模块 |

前端最常见的联动场景是：

1. 后端改了接口
1. 前端重新拉 `/v3/api-docs`
1. `weapp/` 跑 `pnpm gen:api`
1. `back/` 手动改 `src/api/` 和受影响页面

所以，前端学习 `study` 不是为了写 Java，而是为了知道：

- 哪些改动会影响小程序
- 哪些改动会影响后台
- 哪些改动会同时影响两端

### 2.1 Java 后端体系怎么理解

如果你的目标是“从前端切入，最后理解 Java 后端体系”，那就不能只停在接口层。  
`study` 这套后端本质上是一个典型的 Spring Boot 业务系统，前端至少要知道这些层各自做什么：

| 后端层次 | 你在前端侧应该理解成什么 |
| --- | --- |
| `Controller` | 接口入口，负责接收参数、返回结果、定义路径和权限 |
| `Service` | 业务规则中心，决定“能不能做、先做什么、后做什么” |
| `Mapper` / `Repository` | 数据访问层，负责读写 MySQL 等持久化数据 |
| `DTO` / `VO` / `Query` | 前后端交换的数据结构，决定页面能拿到什么字段 |
| `Security` / 登录态 | 鉴权与权限控制，决定谁能访问哪个接口 |
| `Exception` / 返回码 | 统一错误处理，决定前端该提示什么、跳什么状态 |
| `Transaction` | 事务边界，决定一组写操作是否要一起成功或失败 |
| `Common` 模块 | 公共能力复用，通常放工具类、统一返回、配置、鉴权、日志等 |
| 配置与 Profile | 不同环境的开关、端口、数据库、文档、白名单配置 |
| 外部存储 | MySQL、MinIO、Milvus 这些并不是“附件”，而是业务数据的一部分 |

前端读 `study` 时，不要把接口当作一个黑盒请求，而要把它看成一条完整链路：

`页面事件 -> 接口请求 -> Controller -> Service -> Mapper/外部系统 -> 返回契约 -> 前端状态更新`

这条链路里，前端最关心的不是每一层怎么写，而是：

- 哪一层出了问题，应该去哪里查
- 哪个字段是契约字段，不能随便猜
- 哪些能力在后端统一控制，前端不能自己兜底
- 哪些数据不是 MySQL 直接读出来的，而是来自 Milvus、MinIO、缓存或组合查询

## 3. 前端应该先从哪条主线理解 `study`

最好的理解路径不是“先看后端包结构”，而是先看这条链路：

`登录 -> 拉用户信息 -> 拉菜单/路由 -> 进入业务页 -> 调接口 -> 更新状态 -> 再渲染页面`

这条主线适用于 C 端和 B 端：

- 小程序侧：登录、课程、知识树、练习、报告、我的
- 后台侧：登录、动态菜单、权限、系统管理、课程内容管理、学生管理

你只要把这条链路看懂，后面大多数页面都只是“换接口 + 换表单 + 换列表”的问题。

## 4. 页面和接口的全景映射

### 4.1 小程序 C 端对应哪些接口

<table style="width: 100%; table-layout: fixed;">
  <colgroup>
    <col style="width: 16%;">
    <col style="width: 52%;">
    <col style="width: 32%;">
  </colgroup>
  <thead>
    <tr>
      <th style="text-align: left;">页面区域</th>
      <th style="text-align: left;">主要接口</th>
      <th style="text-align: left;">前端理解</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="white-space: nowrap;">登录</td>
      <td><code>/sms/send_wx_code</code>、<code>/student/mobile_login</code>、<code>/student/current_info</code></td>
      <td>校验身份，恢复登录态</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">首页</td>
      <td><code>/content/wx/page</code>、<code>/content/wx/{id}</code>、<code>/course/wx/list</code>、<code>/course/wx/{id}</code></td>
      <td>首页内容、课程入口、详情页</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">知识图谱</td>
      <td><code>/course/list</code>、<code>/knowledge/graph</code></td>
      <td>课程维度知识结构图</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">学习主链路</td>
      <td><code>/student/knowledge_tree/{courseCode}</code>、<code>/student/study_knowledge_point/{kpId}</code>、<code>/student/study_details/{knowledgeId}</code>、<code>/video/urls/{knowledgePointId}</code></td>
      <td>章节树、知识点详情、视频播放</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">练习与报告</td>
      <td><code>/knowledge_point_question/{kpId}</code>、<code>/specialty_question/*</code>、<code>/real_question/*</code>、<code>/simulation_question/*</code>、<code>/module_question/*</code>、<code>/do_question</code>、<code>/do_question_result/*</code></td>
      <td>题目、提交、统计、测评报告</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">我的</td>
      <td><code>/student/current_info</code>、<code>/student/avatar</code>、<code>/student/nickname</code>、<code>/student/password</code>、<code>/student/error_book</code></td>
      <td>个人资料、错题本、学习统计</td>
    </tr>
  </tbody>
</table>

### 4.2 后台管理 B 端对应哪些接口

<table style="width: 100%; table-layout: fixed;">
  <colgroup>
    <col style="width: 16%;">
    <col style="width: 52%;">
    <col style="width: 32%;">
  </colgroup>
  <thead>
    <tr>
      <th style="text-align: left;">页面区域</th>
      <th style="text-align: left;">主要接口</th>
      <th style="text-align: left;">前端理解</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="white-space: nowrap;">登录</td>
      <td><code>/sys_user/username_login</code>、<code>/sys_user/current_info</code></td>
      <td>后台登录、当前用户信息</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">系统用户</td>
      <td><code>/sys_user/page</code>、<code>/sys_user/{id}</code>、<code>/sys_user/reset_pwd/{id}</code></td>
      <td>用户列表、编辑、重置密码</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">角色与菜单</td>
      <td><code>/sys_role/**</code>、<code>/sys_menu/**</code>、<code>/sys_menu/user_tree</code></td>
      <td>角色权限、菜单树、动态路由来源</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">字典与配置</td>
      <td><code>/sys_dict/**</code>、<code>/sys_dict_item/**</code>、<code>/sys_config_nav/**</code>、<code>/sys_param/**</code></td>
      <td>下拉选项、树形配置、导航配置</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">文件管理</td>
      <td><code>/sys_file/page</code>、<code>/sys_file/upload</code>、<code>/sys_file/urls/{ids}</code></td>
      <td>文件列表、上传、URL 映射</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">学生管理</td>
      <td><code>/student/page</code>、<code>/student/{id}</code>、<code>/student/access_validity_period</code>、<code>/student/exam_date</code></td>
      <td>学生列表、有效期、考试日期</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">内容管理</td>
      <td><code>/content/page</code>、<code>/content/{id}</code>、<code>/content/publish</code></td>
      <td>内容列表、发布、封面图</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">课程管理</td>
      <td><code>/course/**</code>、<code>/course/navs</code>、<code>/course/select</code></td>
      <td>课程运营、课程封面、Banner、课程选择</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">知识管理</td>
      <td><code>/knowledge/tree/**</code>、<code>/knowledge/graph</code>、<code>/knowledge/select/**</code></td>
      <td>知识树、图谱、关联选择</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">视频管理</td>
      <td><code>/video/page</code>、<code>/video/upload/init</code>、<code>/video/upload/complete</code>、<code>/video/publish</code></td>
      <td>分片上传、进度、发布</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">题库管理</td>
      <td><code>/question/page</code>、<code>/question/{id}</code>、<code>/question/publish</code>、<code>/specialty_question/names</code>、<code>/real_question/years</code></td>
      <td>题目、专项、真题、发布状态</td>
    </tr>
  </tbody>
</table>

## 5. 前端学习 `study` 时，应该先看哪些文件

### 5.1 先看接口定义

你要先把这些 `controller/` 文件当成“后端能力目录”看，而不是普通请求封装：

- `study-biz/src/main/java/com/zongdiao/study/biz/study/content/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/course/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/student/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/knowledge/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/video/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/question/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/doquestion/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/sys/user/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/sys/config/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/sys/dict/controller/`
- `study-biz/src/main/java/com/zongdiao/study/biz/sys/file/controller/`

### 5.2 再看前端如何消费

`back/` 的前端调用层集中在 `src/api/`，这是你学习后端契约最好的入口。

你会看到两种典型情况：

1. **纯 CRUD**：列表、详情、新增、更新、删除
1. **业务型接口**：发布、导入、上传、图谱生成、批量设置、权限树

### 5.3 最后看页面如何落地

页面里最常见的模式就是：

- 列表页：查询 + 分页 + 表格 + 操作按钮
- 弹窗表单：新增 / 编辑 / 查看
- 树选择：课程、知识点、菜单、导航
- 上传：图片、视频、Excel
- 权限：按钮显示与否

## 6. `study` 的核心接口分组

这部分是前端最应该记住的，因为它直接决定你在页面上该怎么组织数据。

### 6.1 登录与身份

前端重点理解：

- 登录后为什么还要拉一次 `current_info`
- token 是怎么写入和读取的
- 401 时前端应该怎么处理

### 6.2 首页内容与课程

首页不是简单“拉一组卡片”，而是内容和课程两个域叠加：

- 内容域：咨询、最新上架、名师、学员风采、学员评价、FAQ、关于我们、联系我们
- 课程域：免费课程、精选课程、课程卡片、Banner

你要把它理解成：

> 首页是“运营内容 + 课程入口”的组合页，不是单一接口页面。

### 6.3 学习链路

学习链路是 `study` 里最强耦合的部分：

- 课程列表
- 知识树
- 知识点详情
- 视频
- 练习
- 做题记录
- 测评报告
- 错题本

这一段的关键不是“接口多”，而是“前后端的状态流转强”：

- 页面上一个点击会引出后续多个接口
- 练习页不仅展示题目，还要提交记录和统计
- 报告页不是静态结果，而是当天聚合数据

### 6.4 题库与做题

题库相关接口和前端最容易踩坑，因为它既有列表展示，也有统计、提交、流式出题：

- 知识点题
- 专项题
- 真题
- 模拟题
- 模块题
- 做题记录
- 学习分析
- 错题本

前端视角要理解的是：

> 题库不是一张表，而是“题目 + 统计 + 提交 + 分析”的一套业务链。

### 6.5 后台管理的基础设施

这部分看起来很“平台化”，但它是整个后台稳定性的基础：

- 菜单决定路由
- 字典决定表单选项
- 文件决定上传和 URL 映射
- 配置决定导航和页面展示

前端要把它当作“后台复用能力”，而不是单纯的管理页。

## 7. 前端最容易踩的几个坑

### 7.1 响应格式

`study` 的统一响应不是传统 `success/message/result`，而是：

```ts
R<T> = { code, data, msg }
```

前端不要按别的格式去解包，否则会出现“接口成功但页面拿不到数据”的问题。

### 7.2 token 传递

请求头必须按：

```http
Authorization: Bearer <token>
```

来传。  
如果前端拦截器没做对，就会出现：

- 列表接口偶尔 401
- 登录后页面还在跳登录页
- 后端看起来有权限，前端却不生效

### 7.3 Long 类型和字符串

很多 ID 或 Long 字段会下发成字符串。  
前端不要强行按 number 使用，尤其是：

- `studentId`
- `courseId`
- `knowledgeId`
- `videoId`

### 7.4 枚举和值

很多接口里枚举值不是“显示文案”，而是后端 `value`。  
前端必须区分：

- 显示给用户的 label
- 真正提交给后端的 value

### 7.5 数据不在 MySQL

题目数据主要不在 MySQL，而在 Milvus。  
所以“页面没题”不一定是 SQL 表没数据，也可能是：

- Milvus 没导入
- 题目关联关系不对
- 接口入参没传对

### 7.6 C 端和后台不是同一套接口

前端最容易混淆的是：

- `/course/wx/**` 是给小程序的
- `/course/**` 更多是后台管理用
- `/content/wx/**` 是 C 端公开接口
- `/content/**` 是后台管理接口

这两个世界不能混着理解。

## 8. 前端联调时怎么排查问题

如果你是前端，建议按这个顺序排查：

1. 先看接口路径对不对
1. 再看 token 是否带上
1. 再看返回体 `code/msg/data`
1. 再看页面 state 是否正确更新
1. 再看字典、枚举、字符串类型是否匹配
1. 最后看是否是后端数据真的没有

你可以把它当作一个固定的 debug 顺序。

### 常见问题类型

<table style="width: 100%; table-layout: fixed;">
  <colgroup>
    <col style="width: 24%;">
    <col style="width: 76%;">
  </colgroup>
  <thead>
    <tr>
      <th style="text-align: left;">问题现象</th>
      <th style="text-align: left;">优先排查点</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="white-space: nowrap;">页面空白</td>
      <td>接口没调成功、路由没挂上、状态没更新</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">有按钮但点不了</td>
      <td>权限指令 <code>v-auth</code>、路由权限、按钮状态</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">有列表但没数据</td>
      <td>参数不对、字典不对、分页接口不对</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">登录后又跳回登录页</td>
      <td>token 没存住、拦截器没带、401 处理逻辑有问题</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">选项框只有少量选项</td>
      <td>字典项没配、字典缓存没刷新</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;">上传成功但页面没图</td>
      <td>文件 URL 没回填、字段没映射、接口返回值没处理</td>
    </tr>
  </tbody>
</table>

## 9. 前端开发时的典型页面模式

### 9.1 列表页

后台大多数页面都是列表页，典型结构是：

- 顶部查询表单
- 查询 / 重置按钮
- 右侧工具栏
- 中间表格
- 底部分页器
- 操作列

这也是你学习 `back` 的第一个重点页面模式。

### 9.2 弹窗表单

新增和编辑基本都走弹窗：

- 打开弹窗时如果有 ID，就拉详情回填
- 保存时根据是否有 ID 判断新增还是更新
- 上传组件通常在弹窗里
- 验证规则在表单上

### 9.3 树选择

课程、知识点、菜单、导航这类业务，经常用树选择器：

- 选课程
- 选知识点
- 选菜单
- 选配置导航

### 9.4 权限按钮

很多按钮并不是所有人都能看到：

- `v-auth="'sys_user_add'"`
- `v-auth="'content_edit'"`
- `v-auth="'video_upload'"`

所以前端要把“按钮逻辑”和“权限逻辑”分开理解。

## 10. 复杂交互怎么理解

### 10.1 课程 Banner 自动生成

这是 `study` 里很典型的“前端拿后端数据做二次产物”的例子：

- 先从知识图谱接口拿图结构
- 用 G6 在离屏画布上渲染图谱
- 再裁剪、合成背景
- 最后上传到文件服务

前端视角上，它是一个“可视化生成工具”，不是单纯的课程编辑页。

### 10.2 视频上传

视频管理不是普通上传：

- 需要选课程
- 需要选知识点
- 需要分片上传
- 需要上传完成回调
- 需要发布状态

这说明 `study` 的业务数据强依赖“课程 -> 知识点 -> 视频”的关系链。

### 10.3 字典驱动 UI

很多下拉框不是写死的，而是从字典里读：

- 内容类型
- 发布状态
- 展示端
- 课程状态
- 性别
- 知识点类型

这意味着前端页面和后端字典强绑定，改字典时要联动看页面。

## 11. 建议的学习顺序

如果你想系统学习 `study`，推荐顺序是：

1. 先看登录页、请求层、用户信息
1. 再看路由、动态菜单、权限指令
1. 再看字典、文件、系统配置
1. 再看学生管理、系统用户管理
1. 再看内容管理、课程管理、知识管理
1. 再看视频上传、题库、做题、统计
1. 最后看 Banner 生成、图谱、复杂交互

这个顺序的好处是：

- 先学基础设施
- 再学公共能力
- 最后学业务能力

不会一上来就陷入具体业务细节里。

## 12. 前端学习 `study` 的核心结论

你最终要形成的心智模型是：

- `study` 是给小程序和后台共同服务的领域后端
- 前端不是直接和数据库交互，而是和契约交互
- 页面不是孤立的，而是挂在登录、权限、菜单、字典、文件、统计这些能力上
- 学习 `study` 的重点不是记住所有接口，而是记住“接口属于哪一类问题”

### 一句话总结

> `study` 是一个给小程序和后台提供课程、学习、题目、内容、用户和统计能力的领域后端；前端学习它的关键，是先看页面依赖什么，再看接口怎么组织，最后看权限和数据契约怎么落地。
