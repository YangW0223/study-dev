# BACK MBA macOS式锁屏（2026-10-28，UI77）

用户要求参考macOS锁屏、MBA相关背景。首版校园夜景被用户指出“像酒店”，已弃用；改为阶梯案例教室。第76项居中卡片视觉被替代，原Enter／Esc、取消旧请求保护保留。

- 当前资源：[mba-lock-screen-classroom-v2.png](../../../../back/src/assets/mba-lock-screen-classroom-v2.png)，2101948字节；SHA256及构建条目见[asset-build.json](asset-build.json)。生成原图保留在该JSON的source路径，未编辑像素。
- 生成方式：内置image_gen，品牌／文字／时钟／密码UI均非生成图片的一部分。[当前完整提示词](prompt-classroom-v2.txt)；[已弃用首版提示词](prompt.txt)保留供追溯。
- [after.mjs](after.mjs)运行实际Vue页面、所有API拦截，10项通过，0真实密码校验／业务写入；[结果](after.json)。四档尺寸检查时钟与密码区无重叠／越界，背景成功解码；深色可读、Enter显示与Esc取消、取消后旧成功／错误隔离、正确结果恢复原页面筛选均通过。
- [check.log](check.log)：Node24，43文件／290条通过；[build.log](build.log)：构建通过。项目构建插件归档dist.zip后删除dist，实际ZIP含唯一classroom-v2图片。
- 桌面[密码态截图](password-1440x900.png)、[时钟态](clock-1440x900.png)，[手机](password-360x640.png)、[矮窗口](password-640x360.png)、[深色](password-dark.png)。桌面和手机已目视检查。

当前待用户视觉验收；真实账号解锁、手机软键盘和实际部署仍未验证。没有改密码／鉴权接口、客户Logo或知识管理布局。没有提交本批改动或部署。
