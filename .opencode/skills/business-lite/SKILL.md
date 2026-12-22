---
name: business-lite
description: V0.3.7-lite 轻量业务自动化；首次探索验证即生效、日常零模型确定性执行、局部修正自动生效。
---
# 轻量业务自动化（V0.3.7-lite）

用户只需提供四件事：①要操作的业务；②具体操作需求；③测试数据；④本次登录信息。
其余由程序与 Agent 自动完成。不要让用户选择候选知识、确认摘要、封存证据、执行 promote 或维护 Catalog。

## 判断路径（Agent 自动执行）
1. 调用 `node scripts/business-project.mjs status` 确认版本。用 `node scripts/business-run.mjs list` 查本地资产。
2. 调用 `node scripts/business-lite.mjs status <systemId>` 与 `discover <systemId> <businessId>`：
   - 有已生效闭包且 `pending=false` → 日常执行（第 4 节）。
   - 无已生效闭包 → 首次探索（第 3 节）。
   - 执行报告 `STOPPED` 且诊断指向知识 → 局部修正（第 5 节）。
   - `pending=true` → 下次执行会自动用新共享版本复验，无需人工处理。

## 探索前复用
`discover` 返回的 `reusablePublic` 与 `reused` 是已验证的登录、导航、页面、通用组件知识。必须复用，不得重复探索；`unresolved` 只需补充未知环节。知识以精确 `{kind,id,revision,contentHash}` 引用，不读取凭证、真实 URL、原始快照或报告。

## 首次探索（自主探索 → 生成知识 → 确定性验证 → 自动保存生效）
1. 直接用 agent-browser 原生 CLI 探索授权测试系统，按当前 V2 结构化契约生成/更新知识；HTTPS 测试环境首次默认忽略证书错误；只准备测试表单，禁止保存、提交、审批。凭证只在本次会话 stdin 使用，不写入资产、报告、Skill、Git 或命令行参数。
2. 用 `node scripts/business-project.mjs knowledge put <systemId> <file>` 保存每个候选资产，收集返回的精确 contentRef 组成 selection 文件。
3. 用 `node scripts/business-lite.mjs activate <systemId> <businessId> <selectionFile>`，stdin 传本次请求 JSON：
   `{"environment":"test","address":"...","credentials":{"username":"...","password":"...","captcha":"..."},"businessData":{...}}`
   程序会真实运行确定性执行器，校验所有字段值、联动与页面终态。
4. 返回 `KNOWLEDGE_ACTIVATED` 即已自动生效，无需人工确认。`STOPPED` 表示验证失败：原有效知识保持不变，按诊断局部修正后重试。绝不依据 Agent 自述成功判定知识有效。

## 日常执行（识别业务 → 加载知识 → 编译计划 → 确定性执行 → 结果验证）
`node scripts/business-lite.mjs run <systemId> <businessId>`，stdin 传同样的请求 JSON。正常路径程序内部模型调用为 0，不生成证据、不进入 Agent 探索。`inspect <systemId> <businessId>` 可查看字段与阶段摘要。成功后展示脱敏结果（FORM_READY、阶段、回读、CLI/快照/batch、程序耗时），保留表单，不点击提交。

## 局部修正（执行失败 → 精确诊断 → 局部探索 → 最小修改 → 自动生效）
1. `node scripts/business-lite.mjs diagnose <systemId> <reportRef>` 返回 classification、失败页面/字段/组件、依赖与建议目标。
2. Agent 只到失败位置局部探索，确认根因后再改；环境/输入/会话类问题不修改知识。
3. 只修订必要的业务 binding 或公共组件，生成新 revision，用 `knowledge put` 保存；`knowledge diff` 查看差异，`impact` 查受影响业务。
4. 用 `activate` 对受影响业务逐个验证生效。共享知识只切换已验证成功的业务；其他业务保持旧版本并自动标记待验证，下次执行自动复验，不需要全套联合审批，也不要求所有业务同时验证。

## 备份与恢复
沿用 `knowledge workspace backup/restore`；轻量状态与目录、报告一并保存。真实知识与凭证只留内网 Workspace，不提交 Git。

## 边界
仅授权测试系统、专用测试账号、合成数据；终点 FORM_READY；禁止业务保存/提交/审批/支付；禁止 JS 注入、eval、CDP、Playwright 等旁路。日志与对话可能留存凭证，不承诺绝对无留痕。
