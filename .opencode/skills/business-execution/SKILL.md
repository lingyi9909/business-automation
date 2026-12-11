---
name: business-execution
description: 日常确定性配置驱动执行契约，当前真实执行禁用。
---
# 日常执行模式
当前 /business-execute、node scripts/business-project.mjs execute 以及 dist/cli.js execute/resume/verify-release 的真实执行门禁保持关闭。返回 EXECUTE_MODE_DISABLED，不访问业务浏览器，不使用 Agent 逐步操作替代执行器，不批准、发布或安装 DRAFT。
V0.1.11 已验证的合成确定性执行器、batch 优化与复杂页面处理原样保留。后续真实业务执行由经过审核发布的系统及业务配置驱动，按参数、阶段、等待和回读批量执行，正常路径尽量不调用模型；失败停止，异常另行分析。真实提交审批另行研发验收。
