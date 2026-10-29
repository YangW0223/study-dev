# 模板下载反馈与重开会话（UI122／BF-185；原TODO第7节）

2026-10-29；Node24、Chrome开发8911／不可变构建8912，全部业务API拦截，文件为只有fixture-only单元格的合成XLSX，0真实业务写入。

## 当前实现与有效复现

原版unit-before.log为2失败／1通过：空地址仍调用window.open，弹窗未打开时无反馈或手动入口；正常打开为正向对照。before.json两项页面有效失败。阶段修复后追加重开并发场景，unit-session-before.log为1失败／3通过：旧下载锁挡住新会话。

Excel模板下载拒绝空地址并提示；window.open未打开时提示并提供原生手动下载链接，正常打开流程保持。关闭／重开清旧入口与等待，序号保证旧finally不释放新等待，旧响应不填地址。新链接不修改上传／导入请求或权限。upload-session原重开正向用例将window.open成功替身改为非空对象，null由新失败分支用例覆盖。

## 最终验证与早期夹具纠正

- 新增template-download.spec.ts四项；check.log完整71文件／436条通过，build.log构建通过。
- after.json／production.json各2项，extra-final.json／production-extra-final.json各1项，最终开发3项＋构建3项通过；含浏览器实际原生下载、空地址无空白窗口、新旧请求锁与地址隔离，0最终页面异常／真实业务写入。
- download-bytes-final.json记录两个下载与fixture-template.xlsx逐字节一致，均为1374字节有效ZIP/XLSX；验证包含文件内容，不仅文件名／下载事件。
- 首轮after-first.json只检查事件／文件名，实际收到Vite HTML，该通过结论已撤销；first-download-metadata.json保留错误内容的散列／大小。首轮production-first.json下载取消；补浏览器路由夹具后仍失败，记录after-route-first.json／production-route-first.json与corrected日志。
- 下载实际打到隔离服务，开发SPA返回HTML、构建返回404；改由两个QA服务直接提供合成文件，最终重跑通过。dev-server-fixture.mjs及serve-production.py保存重放服务；未修改用户8888、后端或正式文件服务，不把夹具修复计为产品修复。

手工待验：导入弹窗正常下载模板；若窗口受阻，出现手动下载入口且可下载；关闭重开不带旧链接／等待，旧返回不能覆盖新会话。无需改正式文件造空地址或刻意改变浏览器策略。实际文件服务／账号待验，本轮未提交、推送或部署。
