# study 前端视角学习笔记

## 第 01 课：从小程序登录链路开始

> 学习目标：从一个真实页面出发，理解前端请求、统一响应、登录态、Spring Boot Controller、Service、Redis、MySQL 和 Spring Security 如何串起来。

## 一、为什么先学登录

登录是 `study` 中最适合作为入口的业务，因为它会同时涉及：

- 页面表单和按钮事件
- 前端 `services` 请求层
- 统一响应结构 `{ code, data, msg }`
- JWT 登录令牌
- 本地登录态恢复
- `Authorization: Bearer <token>` 请求头
- Spring Security 鉴权
- Redis 中的验证码和 token
- MySQL 中的学员信息
- 登录失败、401 和页面跳转

学习主线：

```text
登录页
  -> services/auth.ts
  -> services/request.ts
  -> POST /student/mobile_login
  -> StudentInfoController
  -> StudentInfoServiceImpl
  -> Redis 校验验证码
  -> MySQL 查询或创建学员
  -> TokenService 创建 JWT
  -> 前端保存 token
  -> GET /student/current_info
  -> 前端保存昵称和头像
```

## 二、先阅读哪些文件

按下面顺序阅读，不要一开始从 Maven 或 Java 语法开始：

| 顺序 | 文件 | 重点 |
| --- | --- | --- |
| 1 | `../weapp/src/subpackages/user/pages/login/index.tsx` | 页面动作、表单状态、登录成功流程 |
| 2 | `../weapp/src/services/auth.ts` | 登录接口的请求路径和参数 |
| 3 | `../weapp/src/services/request.ts` | token 注入、统一响应、401 处理 |
| 4 | `../weapp/src/store/user.ts` | token、昵称、头像如何持久化 |
| 5 | `../weapp/src/services/user.ts` | `current_info` 如何被调用 |
| 6 | `../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/controller/StudentInfoController.java` | HTTP 接口入口 |
| 7 | `../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java` | 登录业务规则 |
| 8 | `../study/study-common/study-common-security/src/main/java/com/zongdiao/study/common/security/service/TokenService.java` | token 解析、保存和失效 |
| 9 | `../study/study-biz/src/main/resources/application.yml` | 端口、白名单和公共配置 |
| 10 | `../study/study-biz/src/main/resources/application-dev.yml` | dev 环境、OpenAPI、数据源和 token 配置 |

## 三、前端页面发生了什么

手机号登录的入口是：


```ts
const token = await loginByPhone(phone, code)
await handleLoginSuccess(token)
```

登录成功后，页面不会只保存 token，而是执行两步：

```ts
useUserStore.getState().setSession(token, '')
const profile = await getUserProfile()
setSession(token, profile.nickname, profile.avatar)
```

原因是：

- 登录接口返回的是 JWT 字符串
- 昵称、头像、学习水平等资料由 `current_info` 接口返回
- 先保存 token，后续请求才有登录凭证
- 拉取用户资料后，再把完整会话写入 store

这里体现了一个重要的前端思维：

> 一个页面动作不一定只对应一个接口；登录通常是“认证接口 + 当前用户接口”的组合。

## 四、请求层如何处理登录态

`weapp/src/services/request.ts` 是所有接口的统一入口。

### 1. 请求头

如果 store 中存在 token，请求会自动带上：

```http
Authorization: Bearer <token>
```

页面不需要自己拼接请求头，也不应该直接调用 `Taro.request`。

### 2. 统一响应

后端接口统一返回：

```ts
interface ApiResponse<T> {
  code: number
  msg: string
  data: T
}
```

当 `code === 0` 时，request 层返回 `data`；否则抛出 `RequestError`，并根据配置显示提示。

因此页面拿到的是：

```ts
const token = await loginByPhone(phone, code)
```

而不是：

```ts
const response = await loginByPhone(phone, code)
const token = response.data.data
```

响应解包已经由请求层完成。

### 3. 401 处理

收到 HTTP 401 时，请求层会：

1. 判断之前是否有 token
2. 清除本地登录态
3. 跳转登录页
4. 抛出登录失效或需要登录的错误

所以页面不应该各自重复实现一套 401 处理逻辑。

## 五、登录态存在哪里

`weapp/src/store/user.ts` 使用 Zustand 管理登录态，同时使用小程序本地存储持久化：

```ts
{
  token: string,
  nickname: string,
  avatar: string
}
```

小程序重启后，`restoreSession()` 会从 `user_session` 恢复 token。

这意味着：

- Zustand 是运行时读取入口
- `Taro.setStorageSync` 是持久化位置
- token 是否存在只能说明“本地认为已登录”
- token 是否真正有效，最终要由后端返回结果确认

因此“本地有 token”不等于“后端一定接受这个 token”。token 过期后，后端返回 401，前端再清理状态。

### 会话未满 7 天，为什么也可能要求重登

2026-10-25 的 BF-058 是本地启动配置问题：旧快捷命令在新终端没有 `TOKEN_SECRET` 时会随机生成签名密钥。JWT 需要先用后端当前密钥验签，再查询 Redis；因此即使 Redis 会话还剩 5～6 天，密钥变化后也会返回 401。不能只看 TTL 就认定登录应当有效。

本次检查确认旧学员令牌无法通过当前进程验签，新建后台令牌可以；当前进程密钥与仓库外 `~/.config/study/dev.env` 原值不同。已备份该文件、仅固定其签名密钥为当前运行值，并让快捷启动命令先加载它。未修改后端源码、接口和产品有效期规则；旧令牌需要重新登录一次，页面及跨重启回归待执行。排查时区分签名失败、Redis 会话缺失、同账号新登录替换及本地缓存清除，启动方法见[后端启动说明](../后端启动说明.md)，脱敏证据见[登录会话排查记录](../环境修复记录/20261025-login-session/record.md)。

## 六、后端 Controller：接口入口

文件：

`study-biz/src/main/java/com/zongdiao/study/biz/study/student/controller/StudentInfoController.java`

关键接口：

```java
@PostMapping("/mobile_login")
public R<String> mobileLogin(@Validated @RequestBody StudentMobileLoginDto dto) {
    return R.ok(studentInfoService.mobileLogin(dto));
}
```

前端请求：

```http
POST /student/mobile_login
Content-Type: application/json

{
  "mobile": "手机号",
  "smsVerificationCode": "验证码",
  "rememberMe": true
}
```

Controller 主要负责：

- 匹配 URL 和 HTTP 方法
- 把 JSON 绑定到 DTO
- 执行 `@Validated` 参数校验
- 调用 Service
- 使用 `R.ok(...)` 包装返回值

Controller 不应该承载完整的登录业务规则；真正的验证码校验、自动注册和 token 创建在 Service 中。

## 七、后端 Service：业务规则中心

文件：

`study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java`

手机号验证码登录的业务顺序是：

1. 根据手机号生成验证码 Redis key
2. 从 Redis 读取验证码
3. 验证码不存在时返回过期错误
4. 验证码不匹配时返回错误
5. 根据手机号查询学员
6. 学员不存在时自动创建学员
7. 设置默认访问有效期
8. 将学员转换为安全上下文使用的用户对象
9. 通过 `TokenService` 创建 JWT
10. 返回 JWT 字符串

对应的 Java 方法是：

```java
@Transactional(rollbackFor = Exception.class)
public String mobileLogin(StudentMobileLoginDto dto)
```

这里的 `@Transactional` 表示登录过程中涉及的数据库写操作发生异常时，事务可以回滚。

### 自动注册

当前实现中，如果手机号对应的学员不存在，登录流程会直接创建学员，并设置：

- 手机号
- 初始密码的加密值
- 默认访问有效期

所以前端不需要先请求“注册接口”。这属于后端业务规则，前端只能按接口契约使用，不能自行推断或复制这套规则。

## 八、短信验证码和 Redis

发送验证码接口是：

```http
POST /sms/send_wx_code
```

Controller 文件：

`study-biz/src/main/java/com/zongdiao/study/biz/study/sms/SmsController.java`

发送接口会调用消息发送策略；登录时，`StudentInfoServiceImpl` 再从 Redis 取出验证码进行比对。

因此验证码链路不是：

```text
前端发送验证码 -> MySQL 保存 -> 登录查询 MySQL
```

而是：

```text
前端发送验证码 -> 后端发送短信并写入 Redis
前端提交验证码 -> 后端从 Redis 读取并校验
```

## 九、白名单与权限

`application.yml` 中配置了接口白名单：

```yaml
security:
    ignore:
        urls:
            - '/sms/**'
            - '/student/mobile_login'
            - '/student/wx_mobile_login'
```

这些接口允许未登录访问，否则新用户无法登录。

但 `/student/current_info` 不在登录白名单中，所以它必须携带 token。

要区分两类控制：

- 前端登录守卫：改善用户体验，提前跳转登录页
- 后端 Spring Security：真正决定请求是否有权限

前端隐藏按钮不是真正的权限控制；即使按钮被隐藏，后端仍然必须校验权限。

## 十、统一响应和错误在前端如何体现

后端使用公共模块中的 `R<T>` 返回统一结构：

```json
{
  "code": 0,
  "data": "JWT 字符串",
  "msg": "操作成功"
}
```

失败时，前端主要关注三类证据：

| 现象 | 优先检查 |
| --- | --- |
| HTTP 401 | token 是否缺失、过期或格式错误 |
| HTTP 200 但 `code` 非 0 | 后端业务校验和 `msg` |
| 网络请求失败 | API_BASE、后端端口、设备网络和服务是否启动 |

## 十一、第一次学习练习

请先不改代码，完成下面的问题：

1. `POST /student/mobile_login` 为什么不需要 token？
2. 登录接口为什么返回字符串，而不是完整用户对象？
3. `current_info` 为什么必须在保存 token 之后调用？
4. token 同时存在于 Zustand 和本地存储中，各自解决什么问题？
5. 如果 `current_info` 返回 401，前端会发生什么？
6. 验证码存在哪里？题目数据又主要存在哪里？两者有什么区别？
7. `@Transactional` 在这条登录链路中保护的是什么？

## 十二、如何验证这条链路

开发环境默认后端端口是 `2097`，dev 环境开启 OpenAPI。

可以按以下顺序验证：

1. 启动 `study` 后确认 `http://localhost:2097/v3/api-docs` 可访问
2. 在 `weapp/` 执行 `pnpm gen:api`
3. 启动小程序并打开登录页
4. 观察发送验证码请求的路径和请求体
5. 观察登录请求是否返回 `code=0` 和 token
6. 观察 `current_info` 是否携带 `Authorization: Bearer ...`
7. 人为清除或替换 token，验证 401 是否清除登录态并跳转登录页

如果出现问题，按这个顺序定位：

```text
小程序请求
  -> HTTP 状态码
  -> 响应体 code/msg/data
  -> Authorization 请求头
  -> Controller 是否命中
  -> Service 业务日志
  -> Redis 验证码或 token
  -> MySQL 学员数据
  -> dev 配置和服务状态
```

## 十三、学完本课后的下一步

下一课学习“登录后的页面访问和权限链路”：

```text
token 恢复
  -> 页面登录守卫
  -> current_info
  -> 学习页
  -> 课程接口
  -> 知识树接口
```

推荐阅读顺序：

1. `weapp/src/utils/auth.ts`
2. `weapp/src/pages/learn/`
3. `study-biz/.../student/controller/StudentInfoController.java`
4. `study-biz/.../course/controller/WxCourseInfoController.java`
5. `study-biz/.../knowledge/controller/KnowledgeInfoController.java`

### 本课结论

从前端角度看，登录不是一个按钮调用一个接口，而是一条完整的身份链路：

> 页面收集信息，services 发送请求，后端校验业务并生成 token，前端持久化 token，再用 token 获取当前用户，之后所有受保护页面都依赖这份登录态。

