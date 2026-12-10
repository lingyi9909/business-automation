---
description: 日常业务执行入口（第一批禁用）
agent: business-browser
subagent: false
---
加载 business-execution Skill。第一批真实执行未授权：直接返回 EXECUTE_MODE_DISABLED，不读取业务参数或凭证，不访问浏览器，不把草稿当已发布资产。仅操作员可在项目根目录独立运行 node scripts/business-project.mjs execute 验证程序拒绝。禁止 Agent shell；使用无参数入口，模板无参数占位及 Shell 块。
