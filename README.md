# Business Automation V0.1.3 — T15 / M02-A 开发准备

本项目遵循 V1.2 研发基线。第三轮独立审核 PASS 仅限 V0.1.2 模拟原型；本次新增 T15 原生 CLI 诊断及真实适配器验证准备，**不是完整 M02 验收**。M01 内网门禁未通过；不进入 M03，不开放正式 Execute Mode、真实业务提交、审批或恢复入口。

## 离线模拟运行

使用已批准的 Node.js 22.16.x 或兼容 22.x 版本，从仓库开发分支取得代码，进入项目根目录。`dist/` 已编译，无需安装 npm 依赖即可运行模拟：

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

`verify-build` 必须在覆盖已提交 dist 前运行：它独立编译到临时目录，逐文件比较 SHA-256 与当前 dist。若任何文件缺失、增加或不一致则失败。未提供企业批准的 npm 缓存，不能承诺内网离线编译；模拟运行不依赖缓存。V0.1.3 当前开发容器 npm 缓存缺失，锁文件离线安装未成功；实际构建使用预装的精确版本依赖，独立构建逐文件比对。锁文件 tarball 完整性及干净离线安装须在具备批准缓存的环境复核。Windows 尚未实测。

## 代码及设计

- `src/config.ts`：严格运行时校验、不可变快照、字段绑定与联动验收、任务摘要和有限文件读取。
- `src/runner.ts`：Mock 阶段执行、会话绑定、快照代次、超时及取消、独立字段验收与证据。
- `src/types.ts`：有限 Action、运行上下文、Adapter 契约与结果类型。
- `src/mock.ts`：模拟页面、代次和取消；非真实浏览器。
- `src/release.ts`：诊断摘要和基于可信启动层固定公钥的发布签名验证原型；无正式执行入口。
- `src/browser-probe.ts`：运行时参数及二进制审批清单，默认拒绝全部文件；真实权限及进程树隔离待验证。
- `tests/runner.test.mjs`：原20项测试，按新契约适配。
- `tests/review-regression.test.mjs`：针对审核新增的37项测试（含两项仅 Linux / Node 22.16+、22.x 的子进程夹具）。
- `docs/review-r1-remediation.md`：整改逐项证据、限制与复审说明；`docs/build-test-r1.log`：实际完整构建测试日志。

`./scripts/check-environment.ps1` 默认只探测命令存在性，不执行 PATH 中的未知二进制。内网版本、命名会话、真实快照语义及批量操作需经授权操作人员实际验证，勿将内网凭证、页面或真实数据传至外部仓库。

## 第二轮整改与跨平台测试

R14 使用单调时钟校验实际截止时间；同步阻塞超时也不返回 FORM_READY。`tests/review-r2.test.mjs` 新增 7 项（5 项超时及 2 项缺省字段语义）。完整验收环境为 Linux / Node 22.16+（22.x）；两项真实子进程夹具仅在此组合执行，其他平台明确跳过而非判通过，其余模拟测试可供诊断。macOS / Node 26 不属于正式支持范围，Windows 真实进程树终止、权限和浏览器隔离必须实际验证。

详见 `docs/review-r2-remediation.md`、`docs/build-test-r2.log`、`docs/m01-validation-checklist.md`。缺省字段真实策略仅完成设计约束，尚未实现；R17 静态表单预检延后。

## T15 / M02-A 原生 CLI 验证准备（V0.1.3）

**真实页面操作只能使用经内网实测的 agent-browser 原生命令。** 禁止 eval、注入 JS、DOM、CDP、Playwright/Puppeteer/Selenium、隐藏接口及任意 CLI/Shell；不支持的能力不得自动降级。

- `src/native-preflight.ts`：固定 version/help 诊断映射，其他页面意图 fail closed，批准记录冻结。
- `scripts/native-preflight.mjs`：授权操作人员本地诊断工具，不是可信生产启动层。
- `scripts/native-fixture-server.mjs`：合成静态测试页，仅回环监听、无脚本/提交/保存；与真实 Adapter 解耦。
- `tests/native-preflight.test.mjs`：T15 拒绝行为、假 CLI 子进程与测试页 HTTP 约束测试；不是实际浏览器测试。新增两项假 CLI 子进程测试同样仅 Linux / Node 22.16+（22.x）。
- `docs/t15-native-cli.md`：强制边界、原生命令映射及 Adapter 契约能力缺口评审。
- `docs/m02-native-validation.md`：Windows 内网操作步骤、19项能力矩阵及脱敏证据要求。
- `docs/m02-capability-report.template.json`：待填写矩阵。
- `docs/build-test-native-preparation.log`：实际构建与测试日志。

真实 agent-browser 未安装于当前开发容器，M02-A 尚无内网通过证据，M02-B/C 仅准备，正式 Execute Mode 禁用。不得把假 CLI 夹具、HTTP 夹具测试或 Mock 耗时当作真实浏览器数据。

## V0.1.4 原生 CLI 合成页候选适配器

M02-B/C 进入候选研发与内网测试阶段，正式 Execute Mode 保持关闭。使用 `node scripts/native-fixture-run.mjs <批准记录绝对路径.local.json>` 在专用隔离 Windows 测试环境运行；脚本自动创建合成页服务，不调用大模型，不接受业务 URL、任意 CLI 或真实提交。实际版本兼容性、强原子契约及 daemon 取消仍待验证。详细命令、负例、指标及接口调整提案见 [M02-B/C 候选验收说明](docs/m02-adapter-candidate.md)。
