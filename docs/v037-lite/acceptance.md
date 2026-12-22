# V0.3.7-lite 验收结果（如实记录）

## 0. 审核整改背景

独立审核对 Commit `a719e6505dc0f37c9774925ac0201ead28e150d9` 的结论为 **NOT PASS**，认可总体架构与轻量化方向，要求只做三项定向整改并补做真实验收：

| 项 | 整改内容 | 落点 |
|---|---|---|
| R71（P0） | 首次探索候选验证失败后，基于本次实际执行的候选知识局部诊断，不依赖已生效业务知识 | `scripts/business-knowledge-lite.mjs`：`verify` 将不完整终态落盘为可诊断 STOPPED；`liteDiagnose` 优先使用报告中的 `knowledgeSources`，并支持从 `candidates/` 读取未生效资产 |
| R72（P0） | 共享知识受影响字段未完整验证时不得提前生效 | `liteRun` 自动复验改为 `allFields:true` 且要求全部非观察字段已提供；失败保留旧闭包与 pending |
| R73（P1） | Catalog/Lite 索引保存失败时状态一致 | `scripts/business-workspace.mjs`：`updateLite` 先写 Lite 临时文件再提交 Catalog，任一保存失败回滚 Catalog 到原有效字节 |

定向测试位于 `tests/business-knowledge-lite.test.mjs`；R73 使用 macOS `chflags uchg` 触发真实 Lite 写入失败。

独立审核对 Commit `a4cf751a1736e2e78772bb623ba665c7e9586c41` 的结论为 **CONDITIONAL PASS**：R71、R73 关闭，认可真实 A/B 浏览器连续运行证据，仅要求两项后续工作：

| 项 | 内容 | 状态 |
|---|---|---|
| R72 剩余易用性 | 分离业务执行结果与共享知识复验结果；合法省略可选字段时用原有效知识执行并返回 `FORM_READY`，新知识保持待验证 | 已完成（代码 + 定向测试），见第 2.4、3 节 |
| 真正 Agent 自主探索与局部修正 | 使用 `business-lite` Skill、空白 Workspace、仅给地址/账号/需求/数据，禁止预导入 M3 资产或固定候选脚本；A 自主生效、B 复用 A 公共知识并自主生效；模拟页面变化由 Agent 局部探索修正并自动生效 | **全部已完成**，见第 2.6、2.7 节 |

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
- B 只传部分业务数据（缺 `tags`）执行：在修复前返回 `STOPPED`、`autoRevalidationVerified:false`，B 仍 `pending:true`、`component:text` 仍 revision 1。审核确认“部分字段成功没有等同于全部知识验证成功”的底线正确，但指出合法省略可选字段时把业务执行成功报为 `STOPPED` 是易用性缺陷。
- **CONDITIONAL PASS 后 R72 剩余修复**：`liteRun` 现将业务执行结果与共享知识复验结果彻底分离——先按待验证闭包判断输入是否覆盖全部非观察字段；未覆盖时用原有效闭包执行并按原始输入契约校验，成功即 `FORM_READY`，`revalidationStatus:"PENDING_COMPLETE_INPUT"`、`autoRevalidated:false`，新知识继续 `pending`；覆盖全部字段时才用新闭包做完整复验，成功才切换。该行为由 `tests/business-knowledge-lite.test.mjs` 的 R72 定向测试覆盖（含 `planDigest` 与旧有效闭包一致、`pending` 保持、完整输入后切换）。
- B 完整字段复验：首次尝试 `ba-run-c1c16db0…` 与第二次 `ba-run-49f895dd…` 均在虚拟下拉字段报 `DROPDOWN_FOCUS_LOST`（真实浏览器交互抖动），`STOPPED` 且旧知识保持；第三次使用不同数据 `ba-run-448348f7-0afc-4978-a750-c4ff8283a56b` 得到 `FORM_READY`、`autoRevalidated:true`、`autoRevalidationVerified:true`，B 切换到 `component:text` revision 2、`pending:false`。
- 两次失败与一次成功均如实记录；失败期间旧有效知识未被强制切换。

### 2.5 真实环境的已知非确定性

`agent-browser 0.45.1` 与 M3 合成应用的多选/虚拟下拉交互偶发 `DROPDOWN_FOCUS_LOST`（两次复验失败）。这是真实浏览器执行抖动，不是 lite 生命周期误判；失败路径按 R72 保留旧知识，重试成功后才切换。Windows 内网试用需继续观察该组件交互稳定性。

### 2.6 真正 Agent 自主探索与知识生效（CONDITIONAL PASS 后）

执行目录：`ba-agent-explore/`；原始记录：`agent-ab-result.md`、`agent-ab-run.log`、`activate-a.json`、`activate-b.json`。

- **输入边界**：空白 Workspace `ba-agent-explore/workspace`（初始仅空目录），仅提供测试地址 `http://127.0.0.1:55335/?mode=request-captcha`、测试账号、A/B 业务需求与测试数据，以及运行环境路径；**未预导入 M3 业务资产，未使用固定候选生成脚本，未读取 `fixtures/v033/m2-knowledge.mjs` / `m3-knowledge.mjs` / `ba-real-acceptance/` 资产**。
- **执行方式**：真实 OpenCode Agent（`opencode/deepseek-v4.1-flash-free`）按 `business-lite` Skill，使用真实 `agent-browser 0.45.1` 原生 CLI 自主 snapshot/点击/输入，观察登录、菜单、列表、抽屉与回读结果，按 V2 Schema 自行编写并通过 `knowledge put` 保存候选资产。
- **首次失败与纠正**：A 首次 `activate` 报 `CLI_FAILED`（`ba-run-60de30be-8bd4-4fbd-a5fe-944f68d118da`），`diagnose` 判定为 `ENVIRONMENT_OR_CLI`；根因是本机 macOS 下原生 CLI 子进程环境缺少 `--no-sandbox` 启动参数。未改知识、未伪造成功；仅在仓库外 `ba-agent-explore/native-macos-shim/` 用加载器提供真实 CLI 路径与启动参数后重跑成功。仓库代码、`agent-browser` 本体、编译器与执行器均未改动。

| 业务 | 结果 | reportRef | 耗时 | CLI 调用 | 回读 | 自生成资产 |
|---|---|---|---:|---:|---:|---|
| `register-a` | `KNOWLEDGE_ACTIVATED` | `ba-run-6936b996-a6e1-4633-8d9b-165d899c47ac` | 5,149 ms | 326 | 3 | 12 项（5 page + auth + component + 4 navigation + business） |
| `register-b` | `KNOWLEDGE_ACTIVATED` | `ba-run-80b8ef62-48a5-4863-adc7-3d5ef32a2385` | 5,189 ms | 326 | 3 | 仅新增 2 项（`navigation:open-register-b`、`business:register-b`） |

两次 `activate` 内部真实确定性执行均为 `FORM_READY`、`login:VERIFIED`、`navigation:VERIFIED`、`name` 字段最终回读 `VERIFIED`，`modelCallsFromProgram:0`、`submissionAuthorized:false`。`discover agent-explore register-b` 列出 A 已生效的 11 项 `reusablePublic`；B 最终闭包复用其中 10 项公共资产，公共资产 revision/contentHash 与 A 完全一致，B 生效后 A 未标 `pending`。凭证仅经 stdin 传入，知识资产中仅含 `input#demo-user` 等定位选择器，无凭证值。

### 2.7 页面变化局部修正（CONDITIONAL PASS 后补做，已通过）

模拟页面变化：在仓库外副本 `ba-agent-explore/fixture-changed/m3-app.jsx` 中把名称字段 `label="Name" name="name"` 改为 `label="Full name" name="full-name"`，以 `BA_ANT_PORT=55336` 启动变化后的合成应用（`http://127.0.0.1:55336/?mode=request-captcha`）；原 `input#name` 定位失效（`get count = 0`），新定位 `input#full-name`（`get count = 1`）。仓库工作树未被页面变化污染。

执行目录与原始记录：`ba-agent-explore/`，`agent-fix-result.md`、`agent-fix-run.log`、`fix-*` 系列 JSON。模型额度恢复后，使用真实 OpenCode Agent（`deepseek/deepseek-v4-pro`）按 `business-lite` Skill 与真实 `agent-browser 0.45.1` 原生 CLI 完成 8 步：

| 步骤 | 结果 | 关键数据 |
|---|---|---|
| 1 复现失败 `run` | `STOPPED` | `ba-run-d554141d-b86c-4f4c-9445-117665c5cbfc`；`failedStep={phase:m2-010,step:binding-9,code:LOCATOR_NOT_FOUND}`；login/navigation `VERIFIED`；5,609 ms / 285 CLI |
| 2 精确诊断 `diagnose` | `FAILURE_DIAGNOSED` | `classification:LOCATOR_OR_ROW_KNOWLEDGE`、`fieldId:name`、`asset:business:register-a@1`、`nextAction:LOCAL_EXPLORATION_REQUIRED` |
| 3 原知识未覆盖 | `generation=3` | A/B 均 `verified:true, pending:false`，`inspect register-a` 仍 `KNOWLEDGE_LITE_READY` / `02a7227d…` |
| 4 真实浏览器局部探索 | 定位确认 | 仅登录、导航到 A 表单抽屉并查看 DOM；未重新探索登录/导航/整业务；`fix-snapshot.json` |
| 5 最小知识修改 | `CANDIDATE_STORED` | 仅 `business:register-a` revision 1→2，`data.fields[0].slots.input.css` `input#name`→`input#full-name`，其余 11 个公共引用全部复用 |
| 6 `activate` 确定性验证 | `KNOWLEDGE_ACTIVATED` / `AUTO_ACTIVATED` | `ba-run-24992548-3165-4ff4-9509-cc44ddf494fb`；新 digest `4d913e7f…`；5,736 ms / 326 CLI / 3 回读；一次通过；`pendingBusinesses:[]` |
| 7 复跑 `run` | `FORM_READY` | `ba-run-97e9efe8-7ab3-4d1b-b095-1942ec49daaf`；`name` 最终回读 `VERIFIED`；6,024 ms / 326 CLI / 3 回读；`modelCallsFromProgram:0`；未保存/提交/审批 |

最终 `generation=4`：A 已切换到 revision 2 新闭包；B 保持 revision 1 原闭包与 `verifiedAt`，未被强制切换，`pendingBusinesses:[]`。全程仅用 agent-browser 原生 CLI，凭证仅经 stdin，未改仓库代码、配置或知识契约，未读取被禁的 M3 资产或固定候选脚本。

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
3. R72 剩余易用性修复已由定向测试覆盖；真实 Agent 自生成的 A/B 业务均只有一个必填名称字段，没有可合法省略的可选字段，因此该项的浏览器场景未额外构造（避免扩大本轮范围）。
4. 业务执行终点仍为 `FORM_READY`，未扩展保存、提交、审批。
