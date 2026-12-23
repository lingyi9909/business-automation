---
description: 复用已生效知识，Playwright Library 确定性准备测试表单至 FORM_READY
agent: business-browser
subagent: false
---
加载 `business-lite` Skill。运行 `node scripts/business-lite.mjs version`、`status <systemId>`、`inspect <systemId> <businessId>` 判断有效性；有已生效知识则直接 `node scripts/business-lite.mjs run <systemId> <businessId>`，stdin 传本次请求 JSON（environment=test、address、credentials、businessData，HTTPS 自签证书 ignoreHttpsErrors=true）。执行器直接调用 Playwright Library，零 CLI 子进程、零模型调用，保留原有行值保护、新增行唯一性与最终回读验证；正常返回 FORM_READY，不提交、不审批。STOPPED 时按 `diagnose <systemId> <reportRef>` 走局部修复路径，禁止隐式回退到任何其他浏览器引擎。
