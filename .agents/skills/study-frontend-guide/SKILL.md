---
name: study-frontend-guide
description: 从前端视角理解 study 的 Java 后端体系、接口契约、页面依赖、权限流转和联调影响，帮助前端开发者学习 study
---

# study 前端视角指南

这个 skill 的目标不是讲 Java 语法，而是把 `study` 的 Java 后端体系讲成前端能理解、能联调、能定位问题的业务能力中心。

适用于用户想从前端视角学习 `study` Java 后端、需要解释接口和页面映射、理解后端分层与运行机制，或排查 `study` 联调问题的场景。

优先阅读 [前端视角理解study.md](../../../前端视角理解study.md) 作为主参考。回答和分析时，默认按下面的顺序组织：

1. 先讲页面或业务场景
2. 再讲对应接口、数据流和返回契约
3. 再讲 Java 后端体系里的分层、鉴权、校验、异常、事务、持久化、配置和部署
4. 再讲权限、字典、文件、统计等支撑能力
5. 最后讲前后端联动影响和排查顺序

使用时注意：

- 以 `weapp/` 和 `back/` 的消费方式来理解接口，但最终要落到 `study-biz`、`study-api`、`study-common` 的 Java 体系上
- 遇到接口变更，先判断影响小程序、后台，还是两端都受影响
- 涉及题库时，明确题目数据主要在 Milvus，不要默认在 MySQL
- 解释问题时优先给出前端可执行的排查顺序，再补充对应的 Java 层定位路径
- 需要讲后端时，必须覆盖 `Controller -> Service -> Mapper -> DB/MinIO/Milvus` 的调用链，以及 Spring Boot、Spring Security、MyBatis、OpenAPI、Profile、事务和异常处理的角色

如果用户进一步要求后端实现细节，再补充 `study-biz` 和 `study-common` 的分层说明、启动配置、环境切换和部署依赖。
