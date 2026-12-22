# 遗留问题与下一步建议（V0.3.7-lite）

## 远端推送状态（如实记录）

本地实验分支已完成独立 Commit（父提交为验收基线 `277565c1...`），并**已通过 SSH 成功推送到远端**：

- 远端分支：`origin/experiment/knowledge-lifecycle-lite`（`lingyi9909/business-automation`），与本地 HEAD 一致，工作树干净。
- 推送方式：SSH（`git@github.com-account2:lingyi9909/business-automation.git`，使用 `lingyi9909` 的 `id_ed25519_github2` 密钥）；本地 `origin` 已切换为 SSH 地址，后续 `git push` 不再走 HTTPS。
- 此前 HTTPS 推送因缺少交互凭证挂起、GitHub 集成 token 无写权限（403）而受阻，现已绕过该通道限制，未合并正式研发分支。
- 离线补丁 `v037-lite.patch`（位于实验分支工作区根目录外的交付目录）仍作为可选交付物保留，可在干净基线上 `git apply --check` 通过。

## 真实验收状态

**macOS 本地真实浏览器验收已完成**（审核允许当前阶段在 macOS 完成），细节见 [acceptance.md](acceptance.md) 第 2 节：真实 OpenCode Agent + 官方 agent-browser 0.45.1 + 本地 Ant Design 合成应用，完成首次探索自动生效、A/B 各三次日常执行、业务字段与共享组件局部修正、R71/R72 真实验证。记录保留在实验工作区 `ba-real-acceptance/`。

**CONDITIONAL PASS 后补充结果**：

1. R72 剩余易用性问题已修复：业务执行结果与共享知识复验结果分离；合法省略可选字段时用原有效知识执行并返回 `FORM_READY`，新知识继续 `pending`。定向测试已通过。
2. 真正 Agent 自主探索已完成：空白 Workspace、仅提供测试地址/账号/业务需求/测试数据，未预导入 M3 资产或固定候选脚本；真实 OpenCode Agent 自主生成 A 的 12 项知识并 `KNOWLEDGE_ACTIVATED`，B 复用 A 的 10 项公共知识、仅新增 2 项并 `KNOWLEDGE_ACTIVATED`。记录在 `ba-agent-explore/agent-ab-result.md`。
3. **页面变化局部修正已完成**：模型额度恢复后，真实 OpenCode Agent（`deepseek/deepseek-v4-pro`）按 `business-lite` Skill 与真实 `agent-browser 0.45.1` 在变化后的合成应用上完成 `run(STOPPED)` → `diagnose` → 局部探索 → 最小修订（仅 `business:register-a` rev 1→2，`input#name`→`input#full-name`）→ `activate(KNOWLEDGE_ACTIVATED)` → 复跑 `FORM_READY`；B 保持原有效闭包未被强制切换。记录在 `ba-agent-explore/agent-fix-result.md` 与 `fix-*` JSON，详见 [acceptance.md](acceptance.md) 第 2.7 节。至此 CONDITIONAL PASS 两项要求全部完成，可申请最终独立验收。

**Windows 内网真实试用仍未完成**，不能声称通过：

1. 授权内网测试系统、专用测试账号与真实业务数据下的首次探索和日常执行。
2. 与 M4 在 Windows 内网的真实耗时、CLI 调用、模型调用对比。
3. 原表格行与无关数据不变的内网业务级校验（本地合成应用中由未改动的 `business-runtime.mjs` 承担，M4 行保护回归保持原状态）。
4. `agent-browser 0.45.1` 与 M3 合成应用多选/虚拟下拉偶发 `DROPDOWN_FOCUS_LOST` 的稳定性，在 Windows 内网继续观察；失败路径已按 R72 保留旧知识，无需新增治理机制。

补测方法：在有 agent-browser 的 Windows 环境按 [windows-deployment.md](windows-deployment.md) 执行；真实 CLI 测试入口为 `BA_M3_NATIVE_CLI=<agent-browser 绝对路径> npm test`（相关用例在变量缺失时按设计跳过）。

## 已知取舍

1. **两套入口并存**：M4 的 evidence/Manifest/promote 代码与 Skill 保留用于兼容，轻量路径不经过它们。任务书允许"不要求立即删除所有历史实现"，但要求逐步收敛；本轮已完成"新路径不依赖旧流程"，**长期收敛尚未做**。建议独立验收通过后再删除重复入口，避免同时维护两套核心编排。
2. **轻量索引 vs M4 catalog**：`lite.json` 是独立于 catalog 的每业务闭包索引。这是实现"未验证业务不被强制切换"的最小信息，不是审计框架；但它与 catalog.active 需要一起备份/恢复（已验证备份原语覆盖整个 Workspace）。
3. **pending 复验的语义**：待验证业务下次执行时直接用新共享版本执行；成功清除 pending，失败保留旧版本与 pending。这意味着失败的那次执行已在页面上留下了表单准备结果（仍为 FORM_READY 或 STOPPED，无持久化副作用），没有"先验证再执行"的额外一次运行。这是刻意减少执行环节的选择。
4. **诊断深度**：`liteDiagnose` 复用 M4 的错误分类与阶段映射，但不要求 experience 证明资产；若失败发生在未被编译计划覆盖的位置，返回 `UNRESOLVED`，需人工判断。
5. **版本标识**：`package.json` 仍为 `0.3.6-dev.m4`，避免改动已验收基线产物；轻量版本通过 `business-lite.mjs version` 与文档标识为 `0.3.7-lite`。正式发布时再统一版本号。

## 建议的下一步顺序

1. 提交最终独立研发验收申请（CONDITIONAL PASS 两项要求均已满足）。
2. 在 Windows 内网完成上节 1–4 项真实试用，记录真实数据（不是协议替身数据）。
3. 若验收通过：确定 lite 为默认路径，逐步废弃 M4 复杂治理 Skill 与 CLI 子命令，减少并行入口。
4. 若验收中发现字段/联动判据不足：优先加强 `checkDeterministicSuccess` 与 `business-runtime.mjs` 的实际回读，不新增证据/防伪框架。
5. 仅在真实数据证明有必要时，再优化共享知识复验策略；保持"未验证不强制切换"的底线。
6. 独立研发验收申请前，确认所有真实运行记录只留内网，不外传凭证、真实 URL 或页面数据。

## 本轮明确不做

- 不换 agent-browser、不引入 Playwright、不重设计编译器/执行器。
- 不进入 M5、不合并正式研发分支。
- 不新建证据封存、摘要校验、防伪或权限审计框架。
- 不用模拟记录代替真实 Agent 探索或浏览器运行。
