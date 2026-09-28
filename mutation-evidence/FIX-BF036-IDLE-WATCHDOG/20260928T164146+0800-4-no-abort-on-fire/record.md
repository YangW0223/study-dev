# FIX-BF036 / 变异 4：no-abort-on-fire（**被杀**）

- 交付项：weapp 模块取题流的**空闲看门狗**（`src/services/learn.ts`）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 16:42:13 +0800
- 结论：**1 条失败（`Tests 1 failed | 34 passed (35)`）：`一个字节都不来：到阈值即判连接已死，abort 并只报一次 onError`**

## 输入身份

- 仓库 `weapp`，HEAD `238d8fe`；被变异文件 `src/services/learn.ts` 恢复后 SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`
- 用例文件 `tests/services/learn.test.ts`（35 条）SHA-256
  `40e897f7958b1b46225f2a108ea553cc5c90076b4002e0dc09cc07cb4086b3fa`
- 环境：macOS 26.7 arm64（Darwin 25.6.0）、Node v24.19.0、Vitest 4.1.11
- 命令（工作目录 `weapp/`）：`npx vitest run tests/services/learn.test.ts`
- 基线 16:41:46（35 条全绿）与其余三条变异共用同一次运行

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线 | `Tests 35 passed (35)` | `logs/baseline.log` |
| 变异后 | `Tests 1 failed \| 34 passed (35)` —— 红在 `expect(abort).toHaveBeenCalledTimes(1)`（`:292`） | `logs/mutant.log` |
| 恢复后 | 同命令复跑 `35 passed` | 批级 `../logs/restored.log` |

## 变异内容

删掉计时器回调里的 `task.abort()` —— 即「判死之后只弹提示，不把请求真的掐掉」。

## 这条变异说明什么

看门狗的作用不只是提示用户，还要把那条 101 分钟超时的请求释放掉：不 abort 的话，
底层请求会一直挂着（真断网时它本来要挂满一个多小时才超时），页面后续重新取流时旧请求仍在，
既占资源也会与新的连接互相干扰。红在「abort 调用次数 0」，说明这条动作确实被断言钉着，不是摆设。

## 结论范围

- 覆盖「到阈值即 abort + 只报一次 onError」；不覆盖 abort 之后小程序运行时是否真的清理 socket（那需要真机）。
- 与变异 2 的分工：变异 2 管「不该报的时候不报」，本条管「该断的时候真断」。
