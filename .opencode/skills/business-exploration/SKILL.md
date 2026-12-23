---
name: business-exploration
description: Playwright CLI 自主业务探索；复用已有公共知识并分阶段沉淀 V2 结构化资产。
---
# Playwright CLI 自主探索

1. 仅使用 Playwright CLI + 官方 `playwright-cli` Skill 操作浏览器；先 `business-lite.mjs discover <systemId> <businessId>` 识别可复用公共知识，已验证的 auth/navigation/pages/components 必须复用，不重复探索。
2. 用独立命名 session 打开授权测试地址；HTTPS 自签证书使用 `.playwright/cli.config.json` 的 `ignoreHTTPSErrors`。定位器优先 `getByRole` / `getByLabel` / `getByTestId` / `getByText` / 稳定 CSS / `frame` iframe 作用域，禁止把快照临时 `e1/e2` 引用写入知识。
3. 使用程序辅助模板生成合法 V2 结构（见 `business-lite` Skill），分阶段保存 auth、page、component、business 资产，避免一次性手写完整复杂 Schema；所有资产通过 `node scripts/business-project.mjs knowledge put <systemId> <file>` 写入。
4. 生成候选后用 `business-lite.mjs activate` 做真实 Playwright Library 确定性验证；返回 `KNOWLEDGE_ACTIVATED` 才算生效，STOPPED 时按 `diagnose` 局部修正。禁止保存、提交、审批；凭证仅本次 stdin 使用。
