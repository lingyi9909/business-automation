# V0.3.8-playwright 真实 OpenCode Agent 闭环验证（macOS 本地）

> 环境：macOS、Node v22.23.4、OpenCode v2.3.0、Playwright CLI `@playwright/cli@0.1.27` + Library `playwright@1.66.1`、本机 Chrome、本地 M3 Ant Design 合成应用（自签名 HTTPS）。
> **不是 Windows 内网私有模型验收**；本文件不将 macOS 结果替代第七节最终验收，也不上传任何真实内网数据、凭证或页面快照。

## 1. 输入边界与隔离方式

- 两次自主探索尝试使用仓库外纯净安装目录 `ba-v038-agent-explore/install`（仅程序、编译产物、固定依赖、Skill、`.playwright/cli.config.json` 与 V2 Schema 契约）与空数据工作区 `ba-v038-agent-explore/data`；**未导入任何 M3 知识资产、未使用固定候选生成脚本、未读取测试应用源码或历史验收报告**。
- 局部修复闭环使用独立副本 `ba-v038-agent-explore/fix/`，基线知识为**显式预置的 M3 合成资产**（仅用于构造可控定位变化与修复验证，不冒充 Agent 自生成知识）。
- 测试账号为虚构合成值，仅经 stdin 传入程序，不写入知识资产、报告或 Git；终点始终 `FORM_READY`，不保存、提交或审批。

## 2. 第七节 1–3 步：完整自主探索复杂业务（未达成，如实记录）

| 尝试 | 模型 | 实测时长 | 真实 CLI 观察 | 结果 |
|---|---|---:|---|---|
| A | `opencode/deepseek-v4.1-flash-free` | 21m38s（人工终止） | 完成登录、进入业务中心、打开业务 A 表单抽屉，真实交互 Category / Owner code 等复杂下拉并回读；未执行 `knowledge put` / `activate` | 未生成知识资产，未触发 `KNOWLEDGE_ACTIVATED` |
| B | `deepseek/deepseek-v4-pro` | 20m45s（人工终止） | 完成登录、展开菜单、进入 Business center，使用 `getByRole` / `getByTestId` 做菜单搜索试探 | 卡在菜单搜索与重复登录，未进入知识入库 |

原始日志（仓库外）：`ba-v038-agent-explore/logs/agent-a-run.log`、`ba-v038-agent-explore/logs/agent-a2-run.log`。

**瓶颈分析**：
1. 任务书第七节要求完整自主探索覆盖复杂下拉框、联动字段、动态明细行，并自行产出可直接通过确定性验证的完整 V2 分层资产（auth/navigation/pages/components/businesses）；这要求模型同时掌握页面结构、组件策略与 V2 Schema 契约。
2. 免费 flash 模型在逐字段试探上耗时过长；强模型虽收敛更快，但在合成应用的菜单搜索环节反复试探，未能进入资产生成。
3. 本轮没有降低验收标准、没有退化为单个普通输入框、没有用预置知识或模拟脚本冒充自主探索；该项**保持未达成**，须在 Windows 内网使用真实私有模型重做完整闭环验收。

## 3. 第七节 4–7 步：真实 Agent 局部探索与最小知识修复（本地达成）

### 3.1 可控定位变化

在仓库外副本 `ba-v038-agent-explore/fix/fixture-changed/m3-app.jsx` 中，把抽屉表单名称字段由 `label="Name" name="name"` 改为 `label="Full name" name="full-name"`，以 `BA_ANT_PORT=55336` 启动自签名 HTTPS 服务。仓库工作树源码未被改动。

### 3.2 闭环执行结果（真实 OpenCode Agent `deepseek/deepseek-v4-pro`，16m02s）

| 步骤 | 命令/动作 | 实际结果 |
|---|---|---|
| 1 复现失败 | `run m3-demo register-a`（55336，不同测试数据） | `STOPPED`；`reportRef=ba-pw-bbe1b1ed-e222-4878-9cde-ddb8bd057ec2`；`failedStep={phase:"m2-034",step:"binding-13",code:"LOCATOR_NOT_FOUND"}`；login/navigation `VERIFIED`；21,796ms / 294 API / **0 CLI 子进程** / `modelCallsFromProgram:0` |
| 2 精确诊断 | `diagnose m3-demo <reportRef>` | `FAILURE_DIAGNOSED`；`classification=LOCATOR_OR_ROW_KNOWLEDGE`、`fieldId=name`、`nextAction=LOCAL_EXPLORATION_REQUIRED`、`suggestedCandidateTarget=business:register-a revision 1` |
| 3 原知识未覆盖 | `inspect register-a` / `register-b` | A digest `f166ad62…`、B digest `e2526fb2…`，均 `verified:true, pending:false` |
| 4 局部探索 | Playwright CLI session `ba-fix-a` | 仅到失败字段附近 snapshot 与定位验证，确认 `Name`→`Full name`（placeholder 未变）；未重新探索登录/导航/整业务 |
| 5 最小修订 | `knowledge put` + `knowledge diff` | 仅 `business:register-a` revision 1→2；diff 仅 `/revision` 与 `/data/fields/0/fieldScope` 两处 |
| 6 确定性验证 | `activate m3-demo register-a selection-a-r2.json` | `KNOWLEDGE_ACTIVATED` / `AUTO_ACTIVATED`；`reportRef=ba-pw-323bdad7-03e4-43d2-9019-fb1109d6cc55`；20,436ms / 909 Playwright API / 33 回读 / **0 CLI 子进程** / `modelCallsFromProgram:0` / `pendingBusinesses:[]`，1 轮通过 |
| 7 复跑与隔离确认 | `run` + `inspect register-a/b` + `status` | A `FORM_READY`（`reportRef=ba-pw-fd3d5f90-c6b6-4478-9e8b-727874cb8fc2`，20,462ms，25 阶段与全部字段回读 `VERIFIED`，新 digest `fd42c85a…`）；B 保持旧 digest `e2526fb2…`、原 `reportRef`、rev1、`pending:false`；`pendingBusinesses:[]` |

原始记录（仓库外）：`ba-v038-agent-explore/fix/logs/agent-fix-run.log`、`ba-v038-agent-explore/fix/logs/agent-fix-result.md`。

### 3.3 验证过程中发现并修正的文档问题

- 真实 Agent 首次按 `diagnose m3-demo register-a` 调用返回 `ENOENT`，随后按 `STOPPED` 报告中的 `reportRef` 调用成功。据此将 `.opencode/skills/business-lite/SKILL.md` 中 `diagnose` 说明明确为 `diagnose <systemId> <reportRef>`，并注明 `<reportRef>` 取自本次失败报告。

## 4. 结论与待验证事项

- **已证明**：Playwright CLI + 官方 Skill 能支撑真实 OpenCode Agent 的页面观察、登录导航与局部探索；Playwright Library 确定性执行器在真实 Agent 生命周期下完成失败精确分类、最小知识修订、自动生效与复跑，业务 B 不受影响；程序内部模型调用与 CLI 子进程均为 0。
- **R77 整改后达成**：见第 5 节，在空白工作区以真实 Playwright CLI 自主观察完成「复杂精确搜索下拉框 + 异步联动字段」的完整探索→知识生成→`activate` 生效→`run` 确定性复跑闭环。
- **Windows 内网待验证**：使用真实私有模型重做完整自主探索（含 A/B 全部重点控件与公共知识复用）及可控定位变化修复闭环，并按内网数据记录耗时、模型调用与错误类型。

## 5. R77 优化后真实自主探索闭环（空白工作区）

- 环境：仓库外纯净安装目录 `ba-v038-r77-explore/install`（程序、`dist`、固定依赖、`.playwright/cli.config.json`、V2 Schema）与空数据工作区 `ba-v038-r77-explore/data`；**未导入任何 M3 知识资产、未读取测试应用源码**；原始 CLI 会话与每步输出见 `ba-v038-r77-explore/logs/agent-explore.log`。
- 减负机制：`business-explore-scaffold.mjs public` 输出可复用公共知识索引（本例为空），`template` 生成 Schema 合法但显式标注 `verification.gaps` 的 V2 结构骨架，`validate` 做即时结构校验；本轮同时修复了脚手架 `parseJson` 入参类型与 `business` 模板空字段/空导航不合法两处缺陷。模板与脚手架均非业务知识或探索证据。
- 真实 Playwright CLI 观察（session `ba-explore-r77`）：登录页 `#demo-user` / `Demo password` / `[data-testid="request-code"]` / `[data-testid="captcha-ready"]` / `Demo code` / `Sign in`；业务中心搜索 `A`→`Register A`；列表页 `section[data-testid="list"]` 下 `Records`→`Open table`→`Add record`；抽屉 `.ant-drawer-open .ant-drawer-content` 中 `Exact code` 复杂下拉实际输入 `A01`、观察 `Loading`→`Ready`→提交后选中 `A01 - Synthetic Alpha`，并观察异步联动框 `Linked name` 由 `Old name` 变为 `Synthetic Alpha` 且出现 `[data-testid="linked-ready"]` 完成标记；同时确认 `section[data-testid="decoy"]` 干扰同名标题，需列表作用域隔离。
- 分阶段沉淀：12 个资产（7 page + 1 auth + 1 navigation + 2 component + 1 business）逐件 `validate` + `knowledge put`，生成精确 `contentRef` selection。
- 验证生效：`business-lite.mjs activate r77-explore explore-dropdown-linked` → `KNOWLEDGE_ACTIVATED` / `AUTO_ACTIVATED`，272 Playwright API、272 次内/272 次浏览器命令、0 CLI 子进程、0 模型调用、1 轮通过、1,920ms。
- 确定性复跑：`business-lite.mjs run r77-explore explore-dropdown-linked` → `FORM_READY` / `STABLE_RUN_VERIFIED`，`name` / `exact` / `linked` 三个字段终态全部 `VERIFIED`，21 次回读、272 Playwright API、0 CLI 子进程、0 模型调用、1,870ms。
