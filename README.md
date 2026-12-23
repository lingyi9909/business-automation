> **当前版本 `V0.3.8-playwright`（分支 `feature/playwright-runtime-v038`）**：以 Playwright 为唯一浏览器自动化技术契约——**Playwright CLI + 官方 Skill 做自主探索**，**Playwright Library 直接调用做确定性执行**，保留 V0.3.7-lite 的轻量知识生命周期（验证即生效、失败局部修复自动生效）。用户只需提供业务、操作需求、测试数据与本次登录信息。入口：`node scripts/business-lite.mjs`（`/business-automate`）；离线检查 `node scripts/windows-v038-check.mjs`，T01 预检 `npm run preflight`。设计、迁移、验收与报告见 [docs/v038-playwright/report.md](docs/v038-playwright/report.md)。
>
> **契约边界**：探索阶段用 Playwright CLI（快照仅用于当次会话，禁止把 `e1/e2` 临时引用写入知识）；执行阶段用 Playwright Library 原生 Locator 自动等待与可操作性检查，零 CLI 子进程、零模型调用；不建双引擎、不隐式回退 agent-browser、不提交审批。旧 agent-browser 分支与下述历史版本说明仅作归档，不代表当前运行约定。

---

# 历史归档：Business Automation V0.3.5 — 真实业务确定性表单准备

保留 /business-explore 智能探索；新增 /business-execute 测试表单准备，Agent 匹配本地业务资产和本次对话参数，用户确认已验证配置后由确定性执行器完成登录、导航、分阶段写入与回读，终点 FORM_READY。正常程序路径内部零模型调用。凭证和地址仅通过本次 stdin，不新增本地凭证配置。真实提交、审批和正式执行仍禁用。

V0.3.5 定向整改：R48 测试 HTTPS 自签证书兼容、R49 Select Enter/Drawer 异常验证、R50 执行模式及报告区分。保留 V0.3.4 组件能力。以实际测试报告和能力矩阵为准，尚未支持的策略不得配置为已验证。详见 [内网使用指南](docs/opencode-v035.md) 与 [配置适配契约](docs/runtime-contract-v034.md)。先基于真实探索资产本地适配；仓库只含脱敏模拟样例，不能把它作为真实试点或审批依据。以下旧版本说明为历史记录。

---

# Business Automation V0.2.3 — 简化智能探索

默认使用 OpenCode Agent + 私有模型 + agent-browser 原生 CLI。无需提前配置系统 JSON、凭证引用或按钮白名单。解压后双击 run-windows-opencode.cmd，输入 /business-explore，再在公司内网 OpenCode 中提供授权测试地址、测试用户名、密码、固定验证码、业务目标与合成数据要求。详见 [V0.2.3 使用指南](docs/opencode-v023.md)。

仅测试表单准备与回读；业务保存、提交、审批、真实执行仍禁用。保留 V0.1.11 确定性执行器及 V0.2.2 可选辅助程序。使用专用测试账号：对话和工具历史可能留存凭证，不主动保存至项目资产。以下旧版本说明均为历史记录，不是当前默认使用前提。

---

# Business Automation V0.2.2 — 真实业务智能探索候选

当前为开发候选，尚未通过独立审核或 Windows 实测。使用已有 Node / OpenCode / agent-browser / Chrome，参考 [V0.2.2 使用指南](docs/opencode-v022.md) 配置本地测试系统，启动 /business-explore。正式执行、保存、提交、审批仍禁用。原 V0.1.11 执行器保持不变。

---

# Business Automation V0.2.1 — 第一批 R24–R28 定向整改 OpenCode 原生集成与业务资产草稿

V0.1.11 用户报告真实 Windows Node24 complex 11阶段通过（76.732秒/159 CLI/14回读）。本批不改合成执行器；只交付 OpenCode 项目配置、Agent、2个 Command、4个公共 Skill、操作员辅助只读观察、登录/退出/会话契约及资产草稿脚手架。真实自动登录与通用业务执行待第二批，不开放正式执行、提交和审批。

- 双击 `run-windows-opencode.cmd`，在项目根目录使用现有私有模型，确认 business-browser 与权限生效。先完成 [R24 权限负例验收](docs/opencode-permission-review-v021.md)，实际 OpenCode 未通过前不开展真实探索。
- 无参数 `/business-explore` 后使用普通消息提供脱敏结构：第一批由操作员先在授权隔离测试会话登录/导航，使用 `run-windows-explore-observe.cmd` 只读观察，按 [人工交接规范](docs/exploration-handoff-v021.md) 脱敏后由 Agent 生成 DRAFT；禁止自动读取原始 reports/。
- `/business-execute`：明确禁用；不读取凭证、不操作真实浏览器。
- 原有合成测试入口保留，Node >=22.16.0（含24.x），无新增运行依赖。

详见 [第一批使用及验收指南](docs/opencode-v020.md) 与 [资产契约](docs/business-asset-contract-v020.md)。真实资产仅本地 `business-assets/local/`，不入 Git，不自动加载草稿 Skill。

---

# Business Automation V0.1.11 — 复杂页状态等待定向整改

用户报告 V0.1.10 Windows / Node24 / 真实 agent-browser：10-baseline PASS（54147ms / 112 CLI / 20回读），10-batch PASS（8891ms / 12 CLI / 20回读），耗时下降83.58%。复杂页在 `complex-verify / wait-hidden` 第89条命令超时（58232ms、0回读）。V0.1.11 仅调整复杂合成页的状态等待、证据和诊断，保留静态性能路径。真实 Windows 本版本待验收，未确认原 timeout 的具体底层根因。完整 M02 未验收，不进入 M03、不合并主分支、不开放正式执行、真实提交或审批。

## Windows 快速开始（无需新增配置或 npm 依赖）

解压后使用已有 Node.js >=22.16.0（含24.x）、agent-browser.exe 及隔离 Chrome，双击相应入口并输入 Y：

- `run-windows-complex.cmd`：本轮专用，确认后直接执行11阶段复杂合成页，不再询问规模、不执行其他测试。
- `run-windows-quick.cmd`：原模式与优化模式各一次。
- `run-windows-performance.cmd`：两个模式各10次，统计中位数及 P95，不串联扩展。
- `run-windows-extended.cmd`：选10/20/30/all、10-baseline/10-batch（20/30同理），或 complex 测试复杂页。
- `run-windows-fixture.cmd`：保留原三例独立测试。

运行时打印阶段、命令编号及耗时，每轮写入 reports 下 checkpoint，最终报告保留部分统计。无需管理员批准文件、手工 JSON 或新工具配置。Chrome/agent-browser 必须与真实业务会话及网络隔离；失败后不复用失败会话，后台清理仍需检查。

本轮优先阅读 [V0.1.11 定向整改与验收指南](docs/complex-state-v0111.md)，历史 [V0.1.10 使用与验收指南](docs/performance-v0110.md)、[真实业务试点接入规范](docs/business-pilot-onboarding-v0110.md)。本轮复杂页候选配置 `examples/native-fixture/complex-plan.json`，仅本地无脚本合成测试，未证明原子一致性、未验证真实 Windows V0.1.11 的新状态命令兼容性或实际复杂组件。严格 T15：只使用 agent-browser 原生 CLI；禁止浏览器 JS 注入、eval、DOM/CDP 等旁路、真实提交审批。

## 离线模拟运行

使用已批准的 Node.js 22.16.0 或更高正式版本（含 24.x），从仓库开发分支取得代码，进入项目根目录。`dist/` 已编译，无需安装 npm 依赖即可运行模拟：

```powershell
node --version
node dist/cli.js validate-config examples/pilot-business/config.json
node dist/cli.js demo
node --test tests/*.test.mjs
```

`mode=mock`、`adapter=mock`、`businessStatus=NOT_CONFIRMED` 明确标识模拟行为。`FORM_READY` 仅表示模拟表单全部独立验收通过，不表示真实业务已提交。`execute`、`resume` 和旧 `verify-release` 命令一律拒绝。`inspect-release-digest <config> <release>` 仅检查两份文件的一致性，不会赋予可信身份或执行许可。

## 离线构建及独立复测

`package-lock.json` 锁定 TypeScript 5.8.3、@types/node 22.19.7 和传递依赖 undici-types 6.21.0（含完整性摘要）。相较初版更新了 Node 类型依赖以使用本地已有的固定版本，无新增运行依赖。

将经企业批准、包含上述精确版本 tarball 与缓存索引的 npm 缓存复制到内网，使用批准的 Node/npm：

```powershell
npm ci --offline --cache C:\approved-npm-cache --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run verify-build
npm run build
npm test
```

`verify-build` 必须在覆盖已提交 dist 前运行：它独立编译到临时目录，逐文件比较 SHA-256 与当前 dist。若任何文件缺失、增加或不一致则失败。未提供企业批准的 npm 缓存，不能承诺内网离线编译；模拟运行不依赖缓存。当前开发容器 npm 缓存缺失，锁文件离线安装未成功；实际构建使用预装的精确版本依赖，独立构建逐文件比对。锁文件 tarball 完整性及干净离线安装须在具备批准缓存的环境复核。Windows 尚未实测。

## 代码及设计

- `src/config.ts`：严格运行时校验、不可变快照、字段绑定与联动验收、任务摘要和有限文件读取。
- `src/runner.ts`：Mock 阶段执行、会话绑定、快照代次、超时及取消、独立字段验收与证据。
- `src/types.ts`：有限 Action、运行上下文、Adapter 契约与结果类型。
- `src/mock.ts`：模拟页面、代次和取消；非真实浏览器。
- `src/release.ts`：诊断摘要和基于可信启动层固定公钥的发布签名验证原型；无正式执行入口。
- `src/browser-probe.ts`：运行时参数及二进制审批清单，默认拒绝全部文件；真实权限及进程树隔离待验证。
- `tests/runner.test.mjs`：原20项测试，按新契约适配。
- `tests/review-regression.test.mjs`：针对审核新增的37项测试（含两项仅 Linux / Node >=22.16.0 的子进程夹具）。
- `docs/review-r1-remediation.md`：整改逐项证据、限制与复审说明；`docs/build-test-r1.log`：实际完整构建测试日志。

`./scripts/check-environment.ps1` 默认只探测命令存在性，不执行 PATH 中的未知二进制。内网版本、命名会话、真实快照语义及批量操作需经授权操作人员实际验证，勿将内网凭证、页面或真实数据传至外部仓库。

## 第二轮整改与跨平台测试

R14 使用单调时钟校验实际截止时间；同步阻塞超时也不返回 FORM_READY。`tests/review-r2.test.mjs` 新增 7 项（5 项超时及 2 项缺省字段语义）。完整验收环境为 Linux / Node >=22.16.0；两项真实子进程夹具仅在此组合执行，其他平台明确跳过而非判通过，其余模拟测试可供诊断。macOS 子进程夹具仍按平台跳过，Node 26 满足最低版本要求但未做实际兼容性验收，Windows 真实进程树终止、权限和浏览器隔离必须实际验证。

详见 `docs/review-r2-remediation.md`、`docs/build-test-r2.log`、`docs/m01-validation-checklist.md`。缺省字段真实策略仅完成设计约束，尚未实现；R17 静态表单预检延后。

## T15 / M02-A 原生 CLI 验证准备（V0.1.3）

**（历史 T15 约定，已被 V0.3.8-playwright 取代）** 当时要求只使用 agent-browser 原生命令；V0.3.8 起统一为 Playwright CLI 探索 + Playwright Library 确定性执行，仍然禁止 eval、注入 JS、直接 CDP、隐藏业务 API 及不支持能力的隐式降级。

- `src/native-preflight.ts`：固定 version/help 诊断映射，其他页面意图 fail closed，批准记录冻结。
- `scripts/native-preflight.mjs`：授权操作人员本地诊断工具，不是可信生产启动层。
- `scripts/native-fixture-server.mjs`：合成静态测试页，仅回环监听、无脚本/提交/保存；与真实 Adapter 解耦。
- `tests/native-preflight.test.mjs`：T15 拒绝行为、假 CLI 子进程与测试页 HTTP 约束测试；不是实际浏览器测试。新增两项假 CLI 子进程测试同样仅 Linux / Node >=22.16.0。
- `docs/t15-native-cli.md`：强制边界、原生命令映射及 Adapter 契约能力缺口评审。
- `docs/m02-native-validation.md`：Windows 内网操作步骤、19项能力矩阵及脱敏证据要求。
- `docs/m02-capability-report.template.json`：待填写矩阵。
- `docs/build-test-native-preparation.log`：实际构建与测试日志。

真实 agent-browser 未安装于当前开发容器，M02-A 尚无完整内网通过证据；M02-B 已有候选适配器，M02-C 待真实验收，正式 Execute Mode 禁用。不得把假 CLI 夹具、HTTP 夹具测试或 Mock 耗时当作真实浏览器数据。

## V0.1.4 原生 CLI 合成页候选适配器

M02-B/C 进入候选研发与内网测试阶段，正式 Execute Mode 保持关闭。历史诊断入口 `node scripts/native-fixture-run.mjs <批准记录绝对路径.local.json>` 保留，普通用户请使用最新一键入口；脚本自动创建合成页服务，不调用大模型，不接受业务 URL、任意 CLI 或真实提交。实际版本兼容性、强原子契约及 daemon 取消仍待验证。详细命令、负例、指标及接口调整提案见 [M02-B/C 候选验收说明](docs/m02-adapter-candidate.md)。

## V0.1.9 性能对比
详见 [性能验收指南](docs/performance-v019.md)。批次失败停止，不自动回退，compact 独立探测且未用于性能计时。12 次 CLI/4 次快照为协议替身正例结果，不是实际性能。

## V0.3.6-dev.m1（阶段研发）

仅 M1 知识基础设施，V1 运行能力不变；V2 只允许结构和引用检查。外部 Workspace、完整历史资产迁移（含额外 Markdown）、备份恢复及知识模板见 [M1 使用指南](docs/opencode-v036-m1.md)。不代表 V0.3.6 完整发布。Type-Enter 仅实际能力探针，不改核心执行器。

## V0.3.6-dev.m2（阶段研发）

公共认证、导航、页面和组件知识已接入原阶段编译器；V2 普通业务仍仅编译，不开放未经准入的执行。V1 兼容入口保留。独立认证须有实际探索证据及用户确认。见 [M2 使用与编译指南](docs/opencode-v036-m2.md)。

## V0.3.6-dev.m3（阶段研发）

Type-Enter、有限键盘降级、精确复合值、只读观察及表单行编排接入原确定性执行器。普通 V2 业务仍仅编译，候选准入待 M4；原 V1 兼容入口保留。详见 [M3 组件与知识契约指南](docs/opencode-v036-m3.md)。

## V0.3.6-dev.m4（研发验证中）

V2 本地知识发现、实际探索记录、候选双摘要、原执行器准入、稳定指针与局部诊断已实现；真实 OpenCode 首次探索和知识生效闭环仍需完整验收，不能将本研发版本视为正式发布。V1 兼容路径保留。详见 [M4 使用指南](docs/opencode-v036-m4.md) 和 [研发验证报告](docs/build-test-v036-m4.md)。
