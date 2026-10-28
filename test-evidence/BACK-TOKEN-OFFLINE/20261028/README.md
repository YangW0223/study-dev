# 令牌下线保护（第 46 项）

2026-10-28，BF-109，实际组件／隔离 API，无真实令牌或业务下线，待用户专用会话回归。

- token-offline-selector-corrected.json：3 项通过，确认前防重复、取消／失败恢复／原请求参数／原成功文案、离页确认不下线；脚本 browser.mjs。
- token-offline-snapshot.json：确认期间修改隔离行，发送的仍是原 username／tokenType，1 项通过；脚本 snapshot.mjs。
- deletes-regression.json：公共 hook 增加可选文案后，原 19 处删除 58 项回归通过。
- check.log：26 文件／185 条全量检查通过。

首轮 token-offline-before.json／token-offline-after.json 的按钮选择器未匹配含空白文本的按钮，不能作为有效旧版复现或产品失败证据；改用中文可访问名称后通过。修改依据为明确的源码缺口，未补造旧版重复下线结果。仅模拟 fixture 用户及非真实令牌，接口边界与权限保持。
