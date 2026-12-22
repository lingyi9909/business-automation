# V0.3.7-lite 验收结果（如实记录）

## 0. 审核整改背景

独立审核对 Commit `a719e6505dc0f37c9774925ac0201ead28e150d9` 的结论为 **NOT PASS**，认可总体架构与轻量化方向，要求只做三项定向整改并补做真实验收：

| 项 | 整改内容 | 落点 |
|---|---|---|
| R71（P0） | 首次探索候选验证失败后，基于本次实际执行的候选知识局部诊断，不依赖已生效业务知识 | `scripts/business-knowledge-lite.mjs`：`verify` 将不完整终态落盘为可诊断 STOPPED；`liteDiagnose` 优先使用报告中的 `knowledgeSources`，并支持从 `candidates/` 读取未生效资产 |
| R72（P0） | 共享知识受影响字段未完整验证时不得提前生效 | `liteRun` 自动复验改为 `allFields:true` 且要求全部非观察字段已提供；失败保留旧闭包与 pending |
| R73（P1） | Catalog/Lite 索引保存失败时状态一致 | `scripts/business-workspace.mjs`：`updateLite` 先写 Lite 临时文件再提交 Catalog，任一保存失败回滚 Catalog 到原有效字节 |

定向测试位于 `tests/business-knowledge-lite.test.mjs`；R73 使用 macOS `chflags uchg` 触发真实 Lite 写入失败。

## 1. 环境与真实运行边界

本轮在 **macOS** 完成本地真实浏览器验证（审核允许），未要求内网业务信息出网：

- Node v22.23.4；官方 `agent-browser 0.45.1` + 系统 Chrome；真实 OpenCode Agent（`opencode run --standalone --auto --model opencode/deepseek-v4.1-flash-free`）。
- 本地 Ant Design 合成业务应用：`fixtures/v033/m3-server.mjs`，`http://127.0.0.1:55416/?mode=request-captcha`，业务 `register-a` / `register-b`。
- 真实验收执行器位于实验工作区外的 `/Users/zhangzhanhui/WorkBuddy/2026-12-22-14-24-06/ba-real-acceptance/`（不写入业务仓库）。它只把 Windows 专有的 `agent-browser.exe` 发现逻辑换成 macOS 真实 CLI 路径；编译器、确定性执行器、结果校验器与 lite 生命周期均为仓库生产代码。
- Windows 内网真实业务试用仍未做，不能声称已通过内网验收。

## 2. 真实浏览器验收结果（OpenCode Agent 执行）

执行清单见 `ba-real-acceptance/RUNBOOK.md`，Agent 原始汇总见 `ba-real-acceptance/oc-summary.md`，逐项 JSON 与报告均保留在该目录及 `workspace-oc2/reports/`。

### 2.1 首次探索并自动生效

| 业务 | 结果 | reportRef | 耗时 | CLI 调用 | 回读 | 关键校验 |
|---|---|---|---:|---:|---:|---|
| register-a | `KNOWLEDGE_ACTIVATED` | `ba-run-9485037b-daae-4f57-9b3b-84da910d0d53` | 17,792 ms | 2,276 | 34 | `verified:true`、`modelCallsFromProgram:0`、`pendingBusinesses:[]` |
| register-b | `KNOWLEDGE_ACTIVATED` | `ba-run-3c8b0e8f-2690-4c9b-9d3a-c88773476fd4` | 24,063 ms | 2,891 | 43 | 复用 A 已沉淀公共知识，共有 19 个公共资产 revision 一致 |

从空 Workspace 开始；Agent 先用 `agent-browser` 真实打开/快照合成应用，再把 V2 候选知识交由 lite 生命周期验证，成功后自动写 catalog 与 lite 索引。没有人工确认摘要、证据封存、独立成功证明或 promote。

为适配本机 `agent-browser 0.45.1` 的无障碍树差异，在真实快照探索后把 `component:tags` 的 `optionRole` 从 `option` 局部修正为 `generic`（候选 revision 3）；这是知识修订，未改编译器/执行器。未修正时 B 在 `tags` 字段报 `LOCATOR_NOT_FOUND`，已进入失败报告并被 R71 诊断精确定位。

### 2.2 A/B 日常确定性执行各三次

| 业务 | 三次结果 | reportRef（三次） | 耗时 | CLI 调用 | 回读 |
|---|---|---|---:|---:|---:|
| register-a | 全部 `FORM_READY` | `ba-run-838fd7ba…` / `ba-run-ba9ba815…` / `ba-run-da1e726a…` | 17,926 / 17,683 / 18,472 ms | 2,276 / 2,276 / 2,281 | 34 |
| register-b | 全部 `FORM_READY` | `ba-run-2beabf7a…` / `ba-run-45afc33b…` / `ba-run-4a02b802…` | 25,082 / 25,497 / 25,469 ms | 2,923 / 2,923 / 2,923 | 43 |

六次执行均 `modelCallsFromProgram:0`、`agentStatus:NOT_RUN`；A 每次 33 项字段校验、B 每次 42 项字段校验全部 `VERIFIED`（含最终回读）。未进入 Agent 探索模式，未产生证据/Manifest。

### 2.3 业务字段局部修正（R71 真实验证）

- 注入失效的 A `name` 控件定位候选并调用 `activate`：`STOPPED`、`verified:false`，`failedStep={phase:"m2-034",step:"binding-13",code:"LOCATOR_NOT_FOUND"}`；已生效知识未被覆盖。
- `liteDiagnose` 返回 `FAILURE_DIAGNOSED`、`knowledgeSource:"EXECUTED_CLOSURE"`、`fieldId:"name"`、`classification:"LOCATOR_OR_ROW_KNOWLEDGE"`、`nextAction:"LOCAL_EXPLORATION_REQUIRED"`。这验证了首次候选失败无需已生效业务知识即可诊断。
- 最小修正（恢复定位并补真实 CSS 备用定位）后 `activate` → `KNOWLEDGE_ACTIVATED`，随后 `run` → `FORM_READY`（`ba-run-7427e1f1…`）。

### 2.4 共享组件变化与 R72 真实验证

- 将 B 的 `tags` 设为可选字段并重新激活；A 升级共享 `component:text` 至 revision 2 并激活：`pendingBusinesses:["register-b"]`，B 仍使用 revision 1。
- B 只传部分业务数据（缺 `tags`）执行：`STOPPED`、`autoRevalidationVerified:false`，B 仍 `pending:true`、`component:text` 仍 revision 1。**部分字段成功没有等同于全部知识验证成功**。
- B 完整字段复验：首次尝试 `ba-run-c1c16db0…` 与第二次 `ba-run-49f895dd…` 均在虚拟下拉字段报 `DROPDOWN_FOCUS_LOST`（真实浏览器交互抖动），`STOPPED` 且旧知识保持；第三次使用不同数据 `ba-run-448348f7-0afc-4978-a750-c4ff8283a56b` 得到 `FORM_READY`、`autoRevalidated:true`、`autoRevalidationVerified:true`，B 切换到 `component:text` revision 2、`pending:false`。
- 两次失败与一次成功均如实记录；失败期间旧有效知识未被强制切换。

### 2.5 真实环境的已知非确定性

`agent-browser 0.45.1` 与 M3 合成应用的多选/虚拟下拉交互偶发 `DROPDOWN_FOCUS_LOST`（两次复验失败）。这是真实浏览器执行抖动，不是 lite 生命周期误判；失败路径按 R72 保留旧知识，重试成功后才切换。Windows 内网试用需继续观察该组件交互稳定性。

## 3. 协议级回归（仍保留）

`tests/business-knowledge-lite.test.mjs` 用 native-CLI 协议替身驱动生产编译器/执行器/校验器，覆盖首次自动生效、失败保留、A/B 各三次、局部修正、共享知识 pending 与备份恢复。新增 R71/R72/R73 三项定向测试后共 8 项，全部通过；这不是真实浏览器验收，真实数据见第 2 节。

## 4. 基础回归（真实执行结果）

| 检查 | 结果 |
|------|------|
| `npm run typecheck` | 通过，无错误 |
| `npm run verify-build` | Build consistency: 20/20 files match; 0 differences |
| `npm test` | 521 tests, 380 pass, 0 fail, 141 skipped, 0 cancelled |

基线审核为 518 tests / 377 pass / 141 skipped；新增 3 项 R71/R72/R73 定向测试全部通过。141 项 skip 仍为依赖真实 agent-browser/Windows 环境的用例，本轮不把它们计为通过。

## 5. 未满足的验收项（如实声明）

1. Windows 内网真实业务试用（授权系统、专用账号、真实内网数据）尚未执行；本轮仅在 macOS 本地 Ant Design 合成应用完成真实验收。
2. 与 M4 在 Windows 内网的真实耗时/CLI/模型调用对比尚未取得；本地真实数据见 [comparison.md](comparison.md)。
3. 业务执行终点仍为 `FORM_READY`，未扩展保存、提交、审批。
