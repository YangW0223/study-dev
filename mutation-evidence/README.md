# 反向对照证据归档

本目录为《三端自动化测试实施方案》的交付证据，不是测试完成清单。
初建时仅包含规则与记录模板；A-1 的既有变异结果待执行者补归档，A-2 仍在实施。
独立候选实现或旧 WIP 的验证不得替代实际交付版本的验收。

## 目录与最小材料

按交付项和执行时间建立目录，例如：

```text
mutation-evidence/
  A-2/
    20260925T223000+0800-close-on-failure/
      record.md
      mutation.patch
      baseline.json
      mutant.json
      restored.json
      logs/
        baseline.log
        mutant.log
        restored.log
```

上例只是命名示例，不代表已执行。A-1 / A-2 / B / C / D 分开归档；同一交付的不同变异分目录。
原 runner 若不支持 JSON，使用它的真实 JUnit XML 或文本报告，在 record.md 写明格式和位置，
不为凑齐示例文件名伪造机器报告。复制 [record-template.md](record-template.md) 开始记录。

每次记录必须包括：

- **输入身份**：代码仓库 HEAD、dirty 状态、测试/被变异文件/夹具/配置的相对路径与 SHA-256。
  存在 WIP 时，补交付涉及的脱敏 WIP patch 或可取回的归档标识；HEAD 本身无法还原 WIP。
  输入含本地配置时只记必要的非敏感配置项，测试使用固定测试凭据，不归档真实密钥。
- **执行环境**：时间及时区、OS、Node/JDK、runner/包管理器版本、依赖 lock 的散列、容器镜像版本。
- **基线**：精确命令、工作目录（可使用工作区相对路径）、退出码、实际用例数量、原始 runner 报告。
- **变异**：mutation.patch、预期失败的用例和断言、实际退出码及失败片段。
  编译失败、依赖加载失败、零用例、数据不足均不能算“变异被杀”；目标行为断言必须真正失败。
- **恢复**：恢复原字节后的 cmp/散列结果、同一测试命令的退出码/数量与通过报告。
  共享工作树始终不施加变异；在隔离副本执行，并确认副本起始内容包含本次所需 WIP。
- **结论范围**：实际交付/候选实现/只读复核三者明确标识；自动化和页面/真机回归分别写状态。

## 留存与补档规则

1. 将脱敏后的 patch、结果与日志随交付提交到本仓库，并在方案完成备注链接到该次 record.md。
   不只写一个本机 `/tmp` 路径；临时目录清理后仍应能审计。
2. 证据不得包含 token、密码、AppSecret、真实手机号、完整环境变量或本地 `.env`。
   对敏感输出做定点脱敏并标明处理位置，保留断言、退出码、数量、时间和变异点；不能删掉失败。
   runner 原始日志会自带两类一次性测试残留，落盘后、`git add` 前按第 7 条清洗。
3. 大型录像/二进制使用团队可访问的持久位置并记录散列；核心文字证据仍随仓库保留。
   证据文件不能因为“属于生成物”统一加入忽略规则；日常验证的大量临时输出可留在别处。
4. 基线不是全绿时，记录既有失败，不能以“变异后仍然红”证明抓住了新增错误。
   至少明确目标用例基线通过、变异后因目标断言失败、恢复后通过，并保留完整运行中的其他失败。
5. 旧交付只有口头结果时标“归档待补”。可以补跑，标注真实补跑时间与输入版本；不能编造旧日志，
   也不能把最新源码的通过结果倒填成旧提交的结果。
6. 恢复后通过只证明该次自动化范围。页面/真机没做时继续写“待页面回归/待真机回归”。
7. **日志入库前清洗**。`mvn`/`surefire` 的原始 stdout 会自带两类一次性、进程内、已失效的凭据形状值：
   Spring Boot 内嵌服务器启动时随机打印的 security password 行，和集成测试自造的假 JWT（`sub` 是固定的假学员号、
   由测试属性里写死的假签名密钥签发）。它们换不来任何真实会话，但按规则 2 仍不该入库。落盘后、`git add` 前执行：

   ```bash
   # 只替换值、不删行，以保持与 record.md 里引用的行号/数量一致（GNU sed 去掉 '' 即可）
   find mutation-evidence/<批次目录>/logs -name '*.log' -print0 |
     xargs -0 sed -i '' -E 's/Using generated security password: .*/Using generated security password: <redacted-random-password>/'
   find mutation-evidence/<批次目录>/logs -name '*.log' -print0 |
     xargs -0 sed -i '' -E 's/Bearer ey[A-Za-z0-9._-]+/Bearer <redacted-it-jwt>/g'
   # 归零自检：两条都必须无输出
   grep -rn "Using generated security password: [0-9a-f]" mutation-evidence/<批次目录>/
   grep -rn "Bearer ey" mutation-evidence/<批次目录>/
   ```

   清洗只针对这两类串，断言、退出码、用例数量、时间戳和变异点一律保留；全仓 `*sha256*` 文件里 178 条散列行钉的都是
   输入文件（源码 / 夹具 / 脚本 / 文档）而非 `logs/*.log` 的字节，所以清洗不会使已归档的反向对照失效。
   2026-09-25/26 两批已入库的日志不追溯清洗，作为已知偏差登记在《三端自动化测试实施方案.md》§6。
