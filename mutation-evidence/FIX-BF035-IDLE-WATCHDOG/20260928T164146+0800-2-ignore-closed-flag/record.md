# FIX-BF035 / 变异 2：ignore-closed-flag（**先存活、补用例后被杀**）

- 交付项：weapp 模块取题流的**空闲看门狗**（`src/services/learn.ts`）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 同日两次施加 —— 第一次在补第 6 条用例之前（存活，原始控制台输出未另存日志，
  结论记在下方「存活史」），第二次 16:41:47 复跑（被杀，`logs/mutant.log`）+0800
- 结论：**1 条失败（`Tests 1 failed | 34 passed (35)`）：`end 事件已到、连接尚未 complete：静默到阈值也不许补报 onError`**

## 存活史必须如实写在这里

第一次施加这条变异时**全绿**（存活）。原因是当时那 5 条用例只覆盖了「服务端 complete（走 success 回调）」这条
关闭路径，没有覆盖「`end` 事件已解析出来、但请求还没 complete」这条 —— 而这条路径在真实代码里就是把 `closed`
置真却**不清计时器**（`dispatchBlock` 末尾那行）。所以「忽略 closed 判断」在当时的测试集上改不出红。

处理方式：**没有把它当缺口归档**，而是去补那条被漏掉的可达路径 —— 新增第 6 条用例
`end 事件已到、连接尚未 complete：静默到阈值也不许补报 onError`，然后重新施加同一条变异并复跑 →
红在该条断言（`expected "vi.fn()" to not be called at all, but actually been called 1 times`）。
这条变异因此从「存活」变成「被杀」，同时那 6 条用例里也多了一条真正钉住 closed 语义的断言。

## 输入身份

- 仓库 `weapp`，HEAD `238d8fe`；被变异文件 `src/services/learn.ts` 恢复后 SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`
- 用例文件 `tests/services/learn.test.ts`（第 6 条用例加入后的 35 条版本）SHA-256
  `40e897f7958b1b46225f2a108ea553cc5c90076b4002e0dc09cc07cb4086b3fa`
- 环境：macOS 26.7 arm64（Darwin 25.6.0）、Node v24.19.0、Vitest 4.1.11
- 命令（工作目录 `weapp/`）：`npx vitest run tests/services/learn.test.ts`
- 基线 16:41:46（35 条全绿）与其余三条变异共用同一次运行

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线（补完 6 条用例后） | `Tests 35 passed (35)` | `logs/baseline.log` |
| 变异后 | `Tests 1 failed \| 34 passed (35)` —— 红在 end 事件那条 | `logs/mutant.log` |
| 恢复后 | 同命令复跑 `35 passed` | 批级 `../logs/restored.log` |

## 变异内容

删掉计时器回调开头的 `if (closed) return` —— 即「连接已经正常关闭之后，看门狗到点仍然报错」。

## 这条变异说明什么

一条流的生命周期有三种收尾：success 回调、`end` 事件、页面主动 `disconnect()`。只有第一种顺手清了计时器，
后两种靠 `closed` 标志挡住重复上报。去掉判断 = 学员已经看到报告页或已经退出练习页，十几秒后凭空弹一条
「取题连接已断开」，一次流还可能报两次 onError。这条变异把三种收尾区分开来钉住。

## 结论范围

- 覆盖「一次流最多一次 onError」与「收尾之后不再补报」。
- 不覆盖真机弹提示后的页面状态（题面保留、组末按钮可交卷），那部分见 `../study-dev/真机回归清单.md` RV-11/RV-13。
