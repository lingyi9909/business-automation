---
name: business-lite
description: V0.3.8-playwright 轻量业务自动化；Playwright 官方 CLI 自主探索、Library 零模型确定性执行、验证即生效、局部修正自动生效。
---
# 轻量业务自动化（V0.3.8-playwright）

用户只需提供四件事：①要操作的业务；②具体操作需求；③测试数据；④本次登录信息。
其余由程序与 Agent 自动完成。不要让用户选择候选知识、确认摘要、封存证据、执行 promote 或维护 Catalog。

## 判断路径（Agent 自动执行）
1. 调用 `node scripts/business-lite.mjs version` 确认版本，用 `node scripts/business-lite.mjs status <systemId>` 与 `discover <systemId> <businessId>` 判断路径：
   - 有已生效闭包且 `pending=false` → 日常执行（第 4 节）。
   - 无已生效闭包 → 首次探索（第 3 节）。
   - 执行报告 `STOPPED` 且诊断指向知识 → 局部修正（第 5 节）。
   - `pending=true` → 下次执行会自动用新共享版本复验，无需人工处理。
2. 探索时加载 `playwright-cli` 官方 Skill 获取 CLI 用法；业务探索策略、知识生成与生命周期控制继续由本 Skill 负责。

## 探索前复用
`discover` 返回的 `reusablePublic` 与 `reused` 是已验证的登录、导航、页面、通用组件知识。必须复用，不得重复探索；`unresolved` 只需补充未知环节。知识以精确 `{kind,id,revision,contentHash}` 引用，不读取凭证、真实 URL、原始快照或报告。

## 首次探索（自主探索 → 分阶段沉淀 → 确定性验证 → 自动保存生效）
1. **复用与减负**：先 `discover`，再 `node scripts/business-explore-scaffold.mjs public <systemId> <selectionFile>` 读取已有公共知识索引（auth/navigation/pages/components 的精确 ref 与 slot 名），已验证部分直接复用，不重复探索。用 `node scripts/business-explore-scaffold.mjs template <systemId> <page|component|business> <id>` 生成带 `verification.gaps` 的合法 V2 结构模板；模型只需按 Playwright CLI 真实观察填入 locator、策略、字段与阶段，不必从零理解完整 Schema。模板与脚手架**不是业务知识、不是探索证据**，不得预置业务字段或联动结果冒充真实探索。
2. 用 Playwright CLI 独立命名 session 探索授权测试系统，按阶段（登录/导航 → 页面与定位器 → 复杂控件 → 业务字段与阶段）把真实观察写入模板；HTTPS 测试环境首次默认忽略证书错误；只准备测试表单，禁止保存、提交、审批。凭证只在本次会话 stdin 使用，不写入资产、报告、Skill、Git 或命令行参数。
3. 定位器优先使用 Playwright 原生能力：`getByRole`、`getByLabel`、`getByTestId`、`getByText`、稳定 CSS、`frame` iframe 作用域，以及控件/表格行作用域定位。**禁止把快照中的临时 `e1/e2` 引用写入业务知识**。原生 `<select>` 用 `selectOption`，Ant Design 等自定义下拉框按真实交互策略填写并回读选中值与联动结果；异步联动字段记录观察依赖与 settled 标记，表格业务保留原有行值保护。
4. 每个阶段产物用 `node scripts/business-explore-scaffold.mjs validate <systemId> <file>` 做即时结构校验，再用 `node scripts/business-project.mjs knowledge put <systemId> <file>` 保存候选资产，收集返回的精确 contentRef 组成 selection 文件。分阶段沉淀，避免一次性生成大批不完整资产。
5. 用 `node scripts/business-lite.mjs activate <systemId> <businessId> <selectionFile>`，stdin 传本次请求 JSON：
   `{"environment":"test","address":"...","credentials":{"username":"...","password":"...","captcha":"..."},"businessData":{...}}`
   程序会调用 Playwright Library 确定性执行器真实运行，校验所有字段值、联动与页面终态；返回 `KNOWLEDGE_ACTIVATED` 后再用 `run` 做确定性复跑。
6. 返回 `KNOWLEDGE_ACTIVATED` 即已自动生效，无需人工确认。`STOPPED` 表示验证失败：原有效知识保持不变，按 `diagnose` 局部修正后重试。绝不依据 Agent 自述成功判定知识有效。

## 日常执行（识别业务 → 加载知识 → 编译计划 → 确定性执行 → 结果验证）
`node scripts/business-lite.mjs run <systemId> <businessId>`，stdin 传同样的请求 JSON。正常路径程序内部模型调用为 0，CLI 子进程调用为 0，不生成证据、不进入 Agent 探索，失败也不隐式回退到 agent-browser。`inspect <systemId> <businessId>` 可查看字段与阶段摘要。成功后展示脱敏结果（FORM_READY、阶段、回读、Playwright API 调用、程序耗时），保留表单，不点击提交。

## 局部修正（执行失败 → 精确诊断 → 局部探索 → 最小修改 → 自动生效）
1. `node scripts/business-lite.mjs diagnose <systemId> <reportRef>` 返回 classification、失败页面/字段/组件、依赖与建议目标；`<reportRef>` 取本次 `STOPPED` 报告中的 `reportRef`。
2. Agent 只到失败位置用 Playwright CLI 局部探索，确认根因后再改；环境/输入/会话类问题不修改知识。
3. 只修订必要的业务 binding 或公共组件，生成新 revision，用 `knowledge put` 保存；`knowledge diff` 查看差异，`impact` 查受影响业务。
4. 用 `activate` 对受影响业务逐个验证生效。共享知识只切换已验证成功的业务；其他业务保持旧版本并自动标记待验证，下次执行自动复验，不需要全套联合审批，也不要求所有业务同时验证。

## 旧知识资产迁移
旧 agent-browser 资产保留在原分支，不做静默修改。迁移到 V0.3.8 需按 `docs/v038-playwright/knowledge-migration.md` 将快照引用与 CLI 专属策略转换为 Playwright 原生定位器，并通过 `activate` 重新验证后方可生效；禁止建设双执行引擎。

## 备份与恢复
沿用 `knowledge workspace backup/restore`；轻量状态与目录、报告一并保存。真实知识与凭证只留内网 Workspace，不提交 Git。

## 边界
仅授权测试系统、专用测试账号、合成数据；终点 FORM_READY；禁止业务保存/提交/审批/支付；禁止 JS 注入、eval、CDP 或其它浏览器旁路。日志与对话可能留存凭证，不承诺绝对无留痕。
