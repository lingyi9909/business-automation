---
description: 日常业务执行入口（第一批禁用）
agent: business-browser
---
任务描述：$ARGUMENTS

加载 business-execution Skill。第一批真实执行未授权：直接返回 EXECUTE_MODE_DISABLED，不读取业务参数或凭证，不访问浏览器，不把草稿当已发布资产。可由操作员在本地运行 `node scripts/business-project.mjs execute` 验证程序拒绝。不要以 Agent 逐步推理代替执行器。
