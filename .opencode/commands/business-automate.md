---
description: 轻量智能 UI 业务自动化（首次探索、日常执行、局部修正自动判断）
agent: business-browser
subagent: false
---
加载 business-lite Skill。用户只需提供要操作的业务、具体操作需求、测试数据、本次登录信息，已提供的不重复询问。先运行 `node scripts/business-lite.mjs status <systemId>` 与 `discover <systemId> <businessId>` 判断路径：无已生效知识则自主探索生成知识并用 `activate` 验证即生效；已有生效知识则直接用 `run` 做零模型确定性执行；执行 STOPPED 则 `diagnose` 后局部探索、最小修改并 `activate` 自动生效。不要让用户确认摘要、封存探索证据、执行 promote 或维护 Catalog；已生效知识优先复用，不重复探索。只准备测试表单至 FORM_READY，禁止保存、提交、审批；凭证仅本次 stdin 使用，不写入文件或 Git。
