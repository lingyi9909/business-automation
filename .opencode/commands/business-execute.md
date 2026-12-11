---
description: 复用已验证业务配置，确定性准备测试表单至 FORM_READY
agent: business-browser
subagent: false
---
加载 business-execution Skill。识别用户本次授权测试系统地址、登录信息、业务目标及数据；匹配本地业务资产，运行 business-run.mjs list/inspect。只在执行就绪校验通过、用户确认具体资产摘要及测试范围后，把本次参数经 stdin JSON 一次性调用确定性执行器。正常路径不逐步接管浏览器。成功 FORM_READY，展示脱敏执行结果并保留表单；失败停止并分析缺口，不自动重试或重新探索后自动执行。禁止业务保存、提交、审批及正式执行。用户提供过的信息不重复询问，不要求本地凭证文件。
