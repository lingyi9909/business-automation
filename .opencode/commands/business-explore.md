---
description: 使用 Playwright CLI 自主探索授权测试系统并沉淀结构化知识
agent: business-browser
subagent: false
---
加载 `playwright-cli` 与 `business-lite` Skill。用户只需提供授权测试地址、测试用户名/密码/固定验证码、目标业务与合成数据；已提供的不重复询问。使用 Playwright CLI 独立命名 session 完成登录、导航、控件交互、联动观察与回读；快照引用仅用于当次会话，禁止写入知识资产。先 `business-lite.mjs discover` 复用已有公共知识，再用程序辅助生成 V2 结构模板、分阶段沉淀新资产，最后用 `node scripts/business-lite.mjs activate <systemId> <businessId> <selectionFile>` 通过 Playwright Library 确定性执行验证生效。终点 FORM_READY；禁止保存、提交、审批；凭证仅本次 stdin 使用，不写入资产、报告或 Git。
