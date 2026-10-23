# 管理后台图片更新记录

执行日期：2026-10-23。环境：本机开发服务 `http://localhost:2097`、本机 Docker MySQL `study_system` 和 MinIO `http://localhost:9001`。

已生成 8 张图片，并实际上传、写入本地开发数据。刷新管理后台后读取新地址。

## 图片与更新范围

| 图片 | 用途 | 实际更新 |
| --- | --- | --- |
| [数学](course-math.jpg) | 蓝色几何与曲线插画，1200 × 800 | 数学课程 `course_icon`、`cover_image` |
| [语文](course-cn.jpg) | 暖色书本与毛笔插画，1200 × 800 | 语文课程 `course_icon`、`cover_image` |
| [英语](course-en.jpg) | 绿色书本、地球与对话气泡插画，1200 × 800 | 英语课程 `course_icon`、`cover_image` |
| [逻辑](course-logic.jpg) | 紫色拼图、分支与灯泡插画，1200 × 800 | 逻辑课程 `course_icon`、`cover_image` |
| [头像 01](avatar-01.jpg) | 蓝色背景人物插画，512 × 512 | 分配给 4 位原头像为空的学员 |
| [头像 02](avatar-02.jpg) | 桃色背景人物插画，512 × 512 | 分配给 4 位原头像为空的学员 |
| [头像 03](avatar-03.jpg) | 绿色背景人物插画，512 × 512 | 分配给 4 位原头像为空的学员 |
| [头像 04](avatar-04.jpg) | 紫色背景人物插画，512 × 512 | 分配给 4 位原头像为空的学员 |

学员共 18 位，其中 16 位的 `avatar`、`avatar_url` 均为空；本次按学员 id 排序循环分配 4 款头像，同时更新这两列。人物为 AI 生成的虚构插画，不表示学员的真实外貌或性别，未修改 `gender`。

另外 2 位学员的已有头像、阶段流转测试课程、首页知识图谱 Banner 均保留。课程与学员更新时间也保持原值。本次属于图片素材和本地数据更新，没有修改前后端源码、接口或产品业务规则。

PNG 原图与对应 JPEG 网页版本均保存在本目录。JPEG 课程图约 164–208 KiB，头像约 50–67 KiB。正式引用的是上传后返回的 MinIO 地址，不依赖生成工具的临时预览地址。

## 生成方式与提示词

使用内置 `image_gen` 工具，每张图片单独生成。课程采用统一的柔和立体插画，头像采用居中人物构图以适配圆形显示。完整逐张提示词及生成原图路径见 [prompts.json](prompts.json)。JPEG 使用 macOS `sips` 缩放和压缩。

## 验证

- 8 张图片通过后端 `/sys_file/upload` 上传，写入文件登记。
- 8 个 MinIO 图片地址均返回 HTTP 200，响应类型为图片，下载内容 SHA-256 与本地 JPEG 一致。
- 4 门课程通过管理后台使用的 `/course/{courseId}` 接口读回，新图标与封面地址一致。
- 16 位学员通过 `/student/{studentId}` 接口读回新头像。
- 管理后台学员列表 `/student/page` 已返回全部 16 位学员的新头像。
- 修改后数据库图片字段与预期完全一致；非目标课程和原有头像未变化。
- 已人工查看 8 张生成原图。尚未在管理后台浏览器中进行页面回归。

详细结果见 [verification.json](verification.json)，上传地址、文件 id 和散列见 [uploaded.json](uploaded.json)。这些文件不包含登录令牌、密码或手机号。

## 恢复

原地址备份：[before.json](before.json)。精确变更：[changes.json](changes.json)。恢复 SQL：[restore.sql](restore.sql)。原 MinIO 对象未删除。

在 `study-dev/` 执行：

```sh
python3 output/admin-images/20261023/apply_images.py restore
```

恢复只处理本次修改的图片字段，在同一事务中核对当前地址仍是本次写入值；发现后续有人更换图片时会报错并回滚，避免覆盖后续修改。恢复不会删除本次新上传的文件。

再次只读验证本次应用结果：

```sh
python3 output/admin-images/20261023/apply_images.py verify
```

脚本仅操作本地 `study-mysql`、`study-redis` 容器以及 `localhost:2097`；上传使用已有管理员登录会话，在内存中读取令牌，不打印或写入文件。
