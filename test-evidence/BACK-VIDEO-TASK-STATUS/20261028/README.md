# 视频任务状态筛选与入口位置（2026-10-28，UI82追加／BF-145）

用户截图：任务已有完成记录，任务状态下拉却显示无数据。原组件useDict("task_status")初始／空字典返回[]，筛选依赖该数组；列表标签已有固定文案，两处定义脱节。改为按服务端VideoUploadStatusEnum的7个有效值提供固定选项，筛选与行标签共用：待上传／上传中／已暂停／处理中／已完成／已取消／失败。未知状态保留原值供排查，不改后端、接口、鉴权或任务数据。

- [check.log](check.log)：Node24 pnpm run check，46文件／313条通过；新增真实组件回归核对选项、原枚举查询、重置及行标签一致性。
- [browser.mjs](browser.mjs)、[browser.json](browser.json)：8911实际视频页、全部API夹具化，task_status字典强制为空，7种选择均发正确筛选参数、表格文案一致，重置清空条件；360px深色选项可选、不超视口，共2项通过，0真实业务写入，不当作真实账号验收。
- [桌面](status-options-desktop.png)与[手机深色](status-options-mobile-dark.png)已目视检查，截图等待弹层过渡完成。
- 首次单测误把分页页大小选项计入，改为限定任务状态select；[首次日志](check-first-attempt.log)保留。首次浏览器用旧input placeholder选择器未命中，改为实际表单select，[原失败报告](browser-first-attempt.json)保留。

用户随后要求上传任务按钮向左、向上移：桌面right／bottom由28改44px，各移动16px；767px以下由16改28px，各移动12px，保留底部安全区。修改video-upload-float/index.vue。位置修改前已记录基线[桌面／手机](float-before.json)，后续用户明确“以上修改不用测试，我自己看下”，因此位置修改后未运行测试或浏览器检查，待用户目视验收；不得把位置基线记录当成修改后通过。

同轮只读核对系统通知：user-news.vue为el-scrollbar+v-for，PAGE_SIZE=10，底部触发下一页并concat，属于分页追加普通滚动，未使用虚拟列表。本次未改通知实现。
