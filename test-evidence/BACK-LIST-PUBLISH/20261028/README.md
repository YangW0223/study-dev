# back 列表发布互斥与反馈（第 53 项，BF-116）

2026-10-28，Node 24、真实列表组件，隔离 Vite 8911，API 全夹具。before.mjs 复现题目／内容三连点各产生 2 次 PUT（before.json 两条失败），未真实发布。刷新等待契约旧版也失败，见 refresh-before.log。

共享 useRowAction 对同页发布互斥、目标等待／其他禁用、成功等待刷新、失败恢复、离页／卸载保护。getDataList 转发原 query Promise，视频保留原 false 页码参数。新增 8 条 hook 及 1 条等待契约，check.log 为 28 文件／214 条通过。

after.mjs 的 after.json 共 12 项：三页各验证一次写入且等待刷新、失败不刷新和手动重试、缓存离页成功／失败无迟到提示。PUT 路径与原 ID／publishStatus 形状对账，全部拦截模拟，实际业务写入 0，页面异常 0。脚本复用旧证据目录 base.mjs 与运行中的隔离服务 8911，不触碰用户 8888／2097；不证明真实数据落点或用户验收。
