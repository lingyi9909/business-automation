---
name: business-execution
description: 复用已生效知识，由 Playwright Library 零模型确定性准备测试表单至 FORM_READY。
---
# Playwright Library 确定性执行

1. 使用 `node scripts/business-lite.mjs status <systemId>` / `inspect <systemId> <businessId>` 识别已生效知识闭包；无生效知识时走探索与 `activate`，不从本 Skill 直接运行未验证候选。
2. 单次 stdin JSON 调用 `node scripts/business-lite.mjs run <systemId> <businessId>`；请求含 environment=test、address、credentials、businessData，HTTPS 自签证书设置 ignoreHttpsErrors=true。凭证仅本次 stdin 使用。
3. 执行器直接调用 Playwright Library，零 CLI 子进程、零模型调用，保留原有行值保护、新增行唯一性、R64 联动证据与最终回读；正常运行期间 Agent 不接管页面。
4. 成功 FORM_READY 后不提交、不审批；STOPPED 时用 `diagnose <systemId> <reportRef>` 进入局部修复路径，禁止隐式回退或双引擎。
