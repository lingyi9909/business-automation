---
description: 日常确定性业务执行入口（当前真实执行禁用）
agent: business-browser
subagent: false
---
加载 business-execution Skill，直接返回 EXECUTE_MODE_DISABLED。当前真实业务执行尚未开放；不读取业务参数或凭证，不访问浏览器，不把 DRAFT 当发布资产，不用 Agent 自主探索替代日常执行。保留 V0.1.11 合成执行器测试能力。
