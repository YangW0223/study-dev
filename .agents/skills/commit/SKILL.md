---
name: commit
description: 为工作区内各仓库生成规范、美观的 Conventional Commits 提交信息并提交
whenToUse: 当用户要求提交代码、生成 commit message、或整理当前改动为提交时
---

# 工作区提交规范

工作区包含四个**各自独立**的 git 仓库，提交必须进入对应目录执行，不能在根目录跨仓库操作：

| 仓库 | 路径 | 历史风格 |
| --- | --- | --- |
| study-dev（联调文档/工作区） | `study-dev/` | 近期已转向 Conventional Commits |
| weapp（微信小程序） | `../weapp/` | **commitlint 强制校验**，husky 提交前跑 lint-staged + commitlint |
| back（管理后台） | `../back/` | 历史混乱（大量 "changes"），新提交统一按本规范 |
| study（后端） | `../study/` | 近期已转向 Conventional Commits |

## 提交信息格式（Conventional Commits）

```
<type>(<scope>): <一句话中文摘要>

[可选正文：分点说明改动，每行 ≤ 100 字符]

[可选 footer：BREAKING CHANGE / 关联 issue]
```

- **type**：`feat`（新功能）、`fix`（修 bug）、`docs`（纯文档）、`refactor`、`perf`、`style`（格式，不影响逻辑）、`test`、`chore`（构建/依赖/工具）、`revert`
- **scope**：用中文业务域即可，如 `首页`、`内容管理`、`content`、`错题本`；跨模块可省略 scope
- **摘要**：一句话说清"做了什么"，不超过 50 字，不要句号结尾，不要写成流水账
- **正文**：改动复杂时写，`-` 分点；**weapp 的 commitlint 要求正文每行 ≤ 100 字符**（曾因此提交失败），超长就拆行或精简

好的例子（取自各仓库近期提交）：

- `feat(首页): 运营内容分区接入真实接口`
- `feat(content): 内容类型扩展六类首页运营内容并新增封面图字段`
- `docs: 更新环境搭建文档，添加 Milvus 题库初始化和题目导入说明`

## 执行步骤

1. 对每个仓库分别 `git status` + `git diff`（改动多时先 `git diff --stat`），弄清本次改了什么；没改动的仓库跳过，不要空提交。
2. 按改动内容写 commit message（格式如上）。改动横跨多个主题时，在同一仓库内**拆成多个提交**（用 `git add <文件>` 分批暂存），一个提交一个主题。
3. 提交前检查：
   - 不得提交密钥、密码、`.env` 等环境文件（发现即提醒用户并跳过该文件）
   - 不得提交 `node_modules/`、构建产物、`target/` 等（正常已被 .gitignore 覆盖，留意例外）
4. 用 heredoc 写多行信息，避免转义问题：
   ```bash
   git commit -m "$(cat <<'EOF'
   feat(内容管理): 新增封面图上传与列表缩略图
   EOF
   )"
   ```
5. weapp 提交失败时看 commitlint/husky 报错逐条修（常见：type 不合法、摘要超 100 字符、正文行超 100 字符）。
6. 提交后向用户汇报：每个仓库的提交哈希 + 标题；**绝不主动 `git push`**，推送必须用户明确要求后再执行。
