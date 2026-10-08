# BF-049 学员 token 可达管理端裸路由 —— 实测原始输出转录

以下两段是本会话终端的原样转录，脚本见同目录 `probe-student-reach.sh`、`probe-pwd-shape.py`。
**两个脚本都不打印手机号、token 与响应正文**，只打印 HTTP 状态码、字节数、业务码与 msg 前缀。

## 第一轮：九条裸路由 + 负对照（2026-10-08 16:46 +0800）

```
登录 http=200 code=0 msg=None token_len=145
--- 学员 token 打管理端裸路由 ---
GET    /sys_user/current_info                         http=200 code=0 bytes=33 msg=None
GET    /sys_role/select                               http=200 code=0 bytes=68 msg=None
GET    /sys_menu/user_tree                            http=500 code=1 bytes=61 msg=系统繁忙，请稍后重试
GET    /sys_dict_item/page                            http=200 code=1 bytes=51 msg=字典id不能为空
GET    /sys_config_dict/select                        http=200 code=0 bytes=2380 msg=None
GET    /sys_file/url?bucketName=question&filename=a.p http=200 code=0 bytes=67 msg=None
GET    /sys_file/download/1                           http=500 code=1 bytes=61 msg=系统繁忙，请稍后重试
GET    /sys_file/download_temp/question.xlsx          http=200 code=None bytes=10669 msg=<non-json>
PUT    /sys_user/pwd                                  http=500 code=1 bytes=61 msg=系统繁忙，请稍后重试
--- 负对照：不带 token ---
GET    /sys_user/current_info                         http=401 code=1 msg=权限不足
GET    /sys_role/select                               http=401 code=1 msg=权限不足
GET    /sys_menu/user_tree                            http=401 code=1 msg=权限不足
```

后端日志（`study/study-biz/logs/debug.log`，16:46:45）记到了 `PUT /sys_user/pwd` 的失败原因：

```
java.lang.NullPointerException: Cannot invoke "com.zongdiao.study.api.sys.user.entity.SysUserInfo.getUsername()" because "sysUserInfo" is null
2026-10-08 16:46:45.203 DEBUG ... Setting error code 500 for exchange HttpServerExchange{ PUT /sys_user/pwd}
```

⇒ 请求**已进入业务方法**并执行完 `update(...)`（NPE 发生在其后的 `getById(userId)` 上），不是被闸门挡下。

## 第二轮：管理端改密接口的两种载荷（16:5x）

```
login http=200 code=0 msg=None
管理端个人设置实际发送的形状（无 userId）: (400, 1, '用户id不能为空')
带 userId 但 id 不存在: (500, 1, '系统繁忙，请稍后重试')
```

第一行同时证出 BF-050：back 的「个人设置 → 修改密码」发的 `pwdForm` 里根本没有 `userId`，
后端 DTO 是 `@NotNull userId`，所以这个功能对任何合法管理员也是必然 400。

## 数据面核对（探针是否动了真数据）

```
$ docker exec -i study-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B study_system -e \
    "select count(*), sum(length(password)), max(user_id) from sys_user_info"'
4	240	12
```

`sys_user_info` 实测 4 行、`max(user_id)=12` ⇒ 探针用的 `userId=999999999` 落不到任何行，
`UPDATE ... WHERE user_id = 999999999` 匹配 0 行，未改任何账号密码；
同时也说明真实管理端 id 是 1–12 的小整数，**可直接枚举**。

## 边界：实测与推断要分开写

- 实测：学员 token 能让这 9 条管理端路由跨过认证闸门进入接口（含 200 返回数据的 5 条、500 进入业务方法的 3 条、400 参数校验的 1 条）；无 token 时同一批路由 401。
- 实测：`/sys_config_dict/select` 回了 2380 字节配置字典、`/sys_role/select` 回了 68 字节角色列表、`/sys_file/download_temp/question.xlsx` 回了 10669 字节模板文件。
- 推断（未执行、也不该执行）：`PUT /sys_user/pwd` 带真实管理端 id 即可改写该管理员密码。本探针**没有**对任何真实账号做过这一步，判据是代码路径（`SysUserInfoServiceImpl:280-287` 的 userId 取自请求体、无旧密码校验、无 token 归属校验）+ 上述"已进入业务方法且 UPDATE 已执行"的读数。
- 实测反证了一条更严重的猜测：改密流程删的是 `user_info:<username>`，而会话键是 `access_token:sys_user:<username>`（`CacheKeyUtil` 与 `TokenService:82,120`）⇒ **不会**立刻踢掉在线管理员会话，属于"下次登录起凭据被换掉"，不是"当场劫持在线会话"。
- 攻击者自己接管管理端还差一道滑块：`POST /sys_user/username_login` 要求 `captchaVerificationCode`（`SysUsernameLoginDto:32-33`）。这一道是**提高成本、不是阻断**，未验证能否绕过。
