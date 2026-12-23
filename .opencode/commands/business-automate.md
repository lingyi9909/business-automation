---
description: V0.3.8-playwright 轻量智能 UI 业务自动化（首次探索、日常执行、局部修正自动判断）
agent: business-browser
subagent: false
---
加载 business-lite 与 playwright-cli Skill。用户只需提供要操作的业务、具体操作需求、测试数据、本次登录信息，已提供的不重复询问。先运行 `node scripts/business-lite.mjs version`、`status <systemId>` 与 `discover <systemId> <businessId>` 判断路径：无已生效知识则用 Playwright CLI 自主探索、生成 Playwright 原生定位器知识并以 `activate` 验证即生效；已有生效知识则直接用 `run` 做零模型、零 CLI 子进程的 Playwright Library 确定性执行；执行 STOPPED 则 `diagnose` 后局部探索、最小修改并 `activate` 自动生效。禁止将快照临时 e1/e2 引用写入知识，禁止失败后隐式回退到 agent-browser，不建设双执行引擎。不要让用户确认摘要、封存探索证据、执行 promote 或维护 Catalog；已生效知识优先复用，不重复探索。只准备测试表单至 FORM_READY，禁止保存、提交、审批；凭证仅本次 stdin 使用，不写入文件或 Git。
