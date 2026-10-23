# 首页内容栏目图片更新记录

日期：2026-10-23。实际更新环境：本机开发后端 `http://localhost:2097`、Docker MySQL `study_system` 与 MinIO。

已上传 24 张图片并更新 24 条内容的 `cover_image`：咨询 6 条、最新上架 5 条、名师 6 条、学员风采 5 条、学员评价 2 条。咨询中包含 1 条未发布草稿，仍保持未发布。

全部内容与图片对照见 [gallery.md](gallery.md)。

## 配图用途

- 咨询：按面试、数学直播、大纲解读、申请材料和时间规划等文章主题配图。
- 最新上架：数学、英语、逻辑、写作沿用相应学科插画，另生成真题练习主题图。
- 名师：6 位老师各使用一张独立的人物插画。
- 学员风采：5 位学员各使用一张人物插画。
- 学员评价：两条评价各使用独立的演示评价者头像。

人物均为虚构插画，不表示实际人物的真实外貌或资历。

当前首页把名师、学员风采和学员评价内容记录的 `coverImage` 显示为头像。评价记录目前并未关联 `student_info` 的学员账号。真实运营可上传对应评价者授权的头像，缺少头像时使用默认头像。本次只替换图片，没有变更页面结构、昵称、评价正文或账号关联规则。

## 生成与文件

使用内置 `image_gen` 单独生成 16 张新图，复用上一批已生成的 8 张学科图及人物头像。全部 24 张提示词见 [prompts.json](prompts.json)；新图生成原始路径见 [generation.json](generation.json)。本目录保存全部 24 张正式使用的 JPEG，以及 16 张新生成 PNG 原图。JPEG 使用 macOS `sips` 缩放压缩。

## 验证

- 24 张图片通过 `/sys_file/upload` 上传到 `content-cover`，保存了文件登记；图片 HTTP 200、图片 Content-Type 和下载 SHA-256 均通过。
- 24 条后台详情 `/content/{id}` 和 5 类后台列表 `/content/page` 均返回新图片。
- 5 类小程序列表 `/content/wx/page` 均返回新图片：咨询可见 5 条、最新上架 5 条、名师 6 条、学员风采 5 条、评价 2 条。
- 未发布草稿 id 21 仍不出现在小程序列表，详情仍返回 `code=1`、`data=null`、`内容不存在或未发布`。
- 对比更新前后全部内容字段及展示端关联，仅目标 `cover_image` 变化。标题、正文、发布状态、发布时间、更新时间、展示端及其他栏目保持原值。
- 已查看全部 16 张新生成图片，复用的 8 张在上一批已查看。尚未执行浏览器或微信开发者工具页面回归。

验证明细：[verification.json](verification.json)。上传地址及散列：[uploaded.json](uploaded.json)。

## 备份与恢复

原内容及地址：[before.json](before.json)。精确变更：[changes.json](changes.json)。恢复 SQL：[restore.sql](restore.sql)。原 MinIO 文件保留。

从 `study-dev/` 执行：

```sh
python3 output/admin-images/20261023-content/apply_content_images.py restore
```

恢复使用事务并核对当前地址仍是本次写入值，防止覆盖后续人工修改。只恢复本批内容图片地址，不回滚上一批课程图片和学员账号头像，也不删除新上传文件。

只读复核：

```sh
python3 output/admin-images/20261023-content/apply_content_images.py verify
```

脚本复用相邻目录 `../20261023/apply_images.py` 的本地上传和数据库辅助函数，恢复时请保留该目录。脚本只连接本机开发环境，令牌仅在内存中读取，不写入记录。
