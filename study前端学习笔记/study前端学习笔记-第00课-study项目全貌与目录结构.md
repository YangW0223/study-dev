# study 前端视角学习笔记

## 第 00 课：study 项目全貌与目录结构

> 学习目标：先知道后端仓库里哪些目录分别负责接口契约、业务实现、公共能力和运行环境，再从前端页面沿请求链路找到对应代码。
>
> 适合对象：主要做 `weapp/` 或 `back/` 的前端开发者。本文帮助你读懂项目和定位代码，不要求先掌握完整 Java 语法。
>
> 路径说明：下文的 `study/...`、`weapp/...`、`back/...` 均相对工作区根目录。

## 一、先建立整体印象

`study/` 是在线学习系统的 Java 后端仓库。前端通过 HTTP API 使用它提供的能力；仓库本身不包含小程序或管理后台页面。

项目使用 Java 21、Spring Boot 3.2 和 Maven 多模块。根 `pom.xml` 负责聚合模块、统一版本和环境 Profile。三个主要模块是：

```text
study-api       定义请求、响应和数据对象
study-common    提供多个业务模块共用的基础能力
study-biz       实现业务接口，是实际启动的 Spring Boot 应用
```

作为前端，你不需要先记住 Java 的所有目录。先记住：页面最终消费的是 HTTP 契约；后端模块划分能帮助你定位契约由谁定义、规则由谁执行、数据从哪里来。

## 二、study 根目录的文件夹

| 目录 | 作用 | 前端什么时候需要关注 |
| --- | --- | --- |
| `study-api/` | 定义接口相关的数据类型，如 DTO、VO、Query、枚举、数据库 Entity 和 MapStruct 转换器。DTO 通常描述请求数据，VO 描述返回数据。 | 接口字段增加、删除或改名时，查看对应 DTO/VO；前端实际仍通过 HTTP JSON 与后端交互，不会直接调用 Java 类。 |
| `study-biz/` | 业务实现和服务启动模块。Controller 是 HTTP 入口，Service 放业务规则，Mapper 负责数据库访问；复杂 SQL、配置、资源和测试也在这里。 | 查某个页面请求的后端实现、错误原因、权限限制或数据组装逻辑时，通常从这里开始。 |
| `study-common/` | 可复用的公共模块，由业务模块按需依赖。详细子模块见下一节。 | 某个接口涉及鉴权、统一返回、异常、缓存、文件或 AI 调用时，查看对应公共组件。 |
| `sql/` | MySQL 初始化数据、结构/数据快照及按需求编号维护的增量迁移脚本。`d16_explanations/` 存放较大的知识点解析导入分片。 | 新字段、新表或数据修复影响接口行为时，核对迁移脚本和目标环境是否已执行。题目数据主要在 Milvus，不在 MySQL。 |
| 工作区文档（`../study-dev/`） | 启动说明、产品规则、联调和学习笔记统一在开发工作区维护，2026-10-22 起取消后端 docs 目录。 | 契约在线查 `/v3/api-docs`；小程序离线快照在 `weapp/api-docs.json`。 |
| `docker/` | 后端镜像构建文件和服务器部署说明。 | 排查部署镜像、容器启动或线上日志挂载问题时查看。 |
| `logs/` | 仓库根目录下的运行日志；`study-biz/` 下面也可能有应用日志。 | 根据请求时间查服务端异常时查看。日志可能包含运行数据，不要当作源码或随意提交。 |
| `.aiassistant/` | 仓库级 AI 助手规则，目前只有简短规则文件。 | AI 编码工具需要读取的项目提示。 |
| `.git/` | Git 版本控制元数据。 | 日常开发不需要直接编辑。 |

## 三、study-common 的子模块

| 子模块 | 主要职责 | 前端视角的例子 |
| --- | --- | --- |
| `study-common-bom/` | 集中管理公共依赖的版本。 | 排查依赖版本冲突时看这里。 |
| `study-common-core/` | 通用返回 `R<T>`、异常处理、Redis 服务、Jackson/Web 配置和公共常量等。 | 统一响应和错误消息、缓存行为的来源。 |
| `study-common-mybatis/` | MyBatis-Plus 配置、分页、基础 Entity、JSON 字段 TypeHandler 等。 | 分页参数、数据库 JSON 字段或映射行为异常时查看。 |
| `study-common-security/` | Spring Security、JWT、token 解析和认证上下文。 | 登录态、401、角色权限和接口白名单相关问题。 |
| `study-common-captcha/` | 验证码接口及资源配置。 | 登录或敏感操作前的人机校验。 |
| `study-common-ai/` | 大模型客户端、`AiChatService` 抽象和 AI 自动配置。 | 后端调用模型失败或模型连接配置异常时查看。业务 Prompt 则在 `study-biz` 的 `com.zongdiao.study.biz.common.ai.AiPrompts`。 |
| `study-common-service/` | MinIO、Milvus 等公共外部服务封装。 | 文件、视频、题库访问的外部服务链路。 |
| `study-common-xss/` | 请求内容的 XSS 清理和相关配置。 | 输入内容被清理或过滤时查看。 |

这些公共模块提供复用能力；具体业务规则仍应回到 `study-biz` 对应 Service 阅读。

## 四、其它重要文件和生成目录

- 根 `pom.xml`：Maven 总入口，定义模块、Java/Spring 版本、统一依赖管理和 `dev` / `prod` Profile。
- `docker-compose.yml`：本地开发用的 MySQL、Redis、MinIO、Milvus 等依赖服务编排；它与 `docker/` 中的后端应用镜像部署文件用途不同。
- `AGENTS.md`：study 仓库内部的开发注意事项，例如缓存和 SQL 直改规则。
- `.gitignore`、`.editorconfig`：Git 忽略规则和文本格式设置。
- `.flattened-pom.xml`：Maven Flatten 插件生成的 POM 文件；各模块的 `target/` 目录也是构建产物，通常不需要手工编辑。
- `.DS_Store`：macOS Finder 生成的目录显示信息，不是项目源码。

## 五、请求从前端到数据的大致路径

前端排查接口时，可以沿这条路径逐层看：

```text
页面事件
  -> weapp services / back src/api
  -> HTTP 请求和 Authorization token
  -> Spring Security 认证与授权
  -> study-biz Controller 绑定参数并做校验
  -> study-biz Service 执行业务规则
  -> Mapper/XML 访问 MySQL，或调用 Redis / Milvus / MinIO
  -> R<T> 统一包装响应
  -> 前端请求层处理 code、错误和 token
  -> 页面更新状态并渲染
```

几个需要分清的概念：

- `study-api` 是服务端源码里的接口数据定义；它不是前端调用地址。URL、HTTP 方法和参数最终以 Controller、开发环境 `/v3/api-docs` 与实际响应为准。
- `study-biz` 的 Controller 定义接口入口，Service 决定业务规则。看到字段存在于 VO，并不代表当前用户一定有权限拿到它，也不代表数据无需额外计算。
- MySQL 保存结构化业务数据；Redis 常用于 token、验证码、缓存和临时状态；题目主要来自 Milvus 的 `question` 库、`question_info` 集合；MinIO 存储图片、文件和视频对象。一个页面的数据可能由多个来源组合而成。
- 2026-10-28 后台视频任务补充：小于32MB仍整文件直传，较大文件仍分片，但两种方式都在MySQL的`video_upload_task_info`保存任务；页面刷新后从`GET /video_upload_task/page`重新读取，不依赖浏览器临时历史。`uploadMode`区分整文件与分片，处理中的`merging`不等于完成；只有后续异步转码／写视频成功才为`completed`。整文件重新选择同一文件从头上传，分片才有断点恢复；MinIO仍保存原片／HLS，任务表不保存视频字节。详见唯一产品规则文档中的“后台视频统一持久任务”。
- `R<T>` 是服务端统一返回包装，前端请求层可能会进一步解包。排查时要区分 HTTP 状态码、业务 `code`、`msg` 和 `data`。
- 前端隐藏按钮或路由守卫主要改善体验，真正的接口访问限制仍由后端认证、授权和业务校验决定。

## 六、前端如何找到对应的后端实现

不要只按目录名猜。建议从一个真实页面动作开始，按下面顺序追踪：

1. 找页面在哪里发起请求，以及加载、成功、失败、重试后分别呈现什么状态。
2. 找前端请求定义：小程序通常在 `weapp/src/services/`，后台通常在 `back/src/api/`。
3. 用 URL 和 HTTP 方法定位 `study-biz` 的 Controller，确认请求参数、校验和权限注解。
4. 进入被调用的 Service，确认数据口径、状态判断、默认值、事务和异常行为。
5. 需要时继续看 Mapper、XML SQL，或 Redis/Milvus/MinIO 等外部服务调用。
6. 回到 DTO/VO 和 `/v3/api-docs` 核对前端真正依赖的字段，再检查前端状态是否按契约处理。

一个页面不一定只调用一个接口；一个接口也可能拼装多张表或多个存储的数据。因此要同时看请求顺序、响应消费方式、权限和失败状态。

## 七、建议的学习顺序

学习时以页面和用户动作作为入口，再逐渐向后端实现深入：

1. 阅读本课，熟悉仓库边界和数据存储职责。
2. 阅读同目录的 [第 01 课：登录链路](./study前端学习笔记-第01课-登录链路.md)，理解 token、Redis、当前用户信息和 Spring Security。
3. 选择熟悉的页面，按“前端请求 → Controller → Service → 数据来源 → 响应状态”追踪一个完整功能。可从课程列表、知识树、练习提交或报告页开始。
4. 再学习后台接口中的 CRUD、分页、动态菜单和权限；前端调用通常在 `back/src/api/`，页面操作在 `back/src/views/`。
5. 最后学习缓存、事务、异常、配置 Profile、文件/视频、题库和 AI 等专题，不必一次读完整个 Java 仓库。

建议搭配阅读：

- [后端启动说明](../后端启动说明.md)：当前模块、开发依赖、配置加载与启动检查。
- [产品业务逻辑与规则](../产品业务逻辑与规则.md)：业务行为和统计口径。
- [前端视角理解 study](../前端视角理解study.md)：页面和接口分组全景。
- [工作区 AGENTS 规则](../AGENTS.md)：联调、测试、数据与文档维护约定。

涉及接口变更时，开发环境 `/v3/api-docs` 是契约核对来源；`weapp/` 需评估是否执行 `pnpm gen:api` 并修改消费处，`back/` 需搜索手写的 `src/api/` 定义和页面引用。

## 八、自测问题

1. 新增一个响应字段时，哪些位置可能需要一起调整？
2. 如果 Controller 返回 HTTP 200，但统一响应 `code` 非成功，前端应该先看哪几处？
3. 登录 token、题目、图片/视频对象通常分别由什么组件保存或处理？
4. 为什么改了 Service 里的业务判断后，仍需核对对应页面状态和接口契约？
5. 为什么前端按钮隐藏不能代替后端权限校验？

### 本课结论

理解 `study` 不需要从 Java 语法或所有目录开始。先选一个页面动作，沿接口、权限、业务规则和数据落点走完整条链路；这样每个后端目录都会对应到前端实际要展示、提交或处理的行为。
