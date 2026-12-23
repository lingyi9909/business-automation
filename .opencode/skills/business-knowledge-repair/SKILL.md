---
name: business-knowledge-repair
description: 从 STOPPED 报告定位失效知识，Playwright CLI 局部探索并最小修订后自动复验生效。
---
# 局部知识修复

1. `node scripts/business-lite.mjs diagnose <systemId> <reportRef>` 读取 classification、失败阶段/字段、绑定与建议目标；环境/输入/会话类问题不修改知识。
2. 仅用 Playwright CLI 到失败位置局部探索，读取实际定位器、作用域与状态；不写入快照临时引用。
3. 只修订必要的业务 binding 或公共组件，生成新 revision 并用 `knowledge put` 保存；`knowledge diff` 查看差异，`impact` 查受影响业务。
4. 用 `business-lite activate` 对受影响业务逐个通过 Playwright Library 确定性执行复验；共享知识只切换验证成功的业务，其他业务保持旧版本并标记 pending，下次执行自动复验。
