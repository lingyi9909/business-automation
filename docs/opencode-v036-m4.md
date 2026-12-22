# V0.3.6-dev.m4 知识闭环使用说明（研发验证中）

仅授权内网测试环境，目标 FORM_READY，不保存、不提交、不审批。复用原执行器和原生 agent-browser。真实私有模型探索及知识只保存在内网，不传外网。当前代码尚未通过 M4 全部实测，不能视为正式发布。

## 1. 自然语言与入口

- 首次探索：提供测试系统地址、登录信息、目标业务及合成数据，Agent 加载 business-system-exploration 和 business-v2-exploration。先查本地知识、复用已知公共部分，再操作未知差异。
- 日常执行：提供已知业务和本次数据，Agent 加载 business-execution，普通 list/inspect/run 优先匹配稳定 V2。候选未稳定时保留已有 V1；稳定 V2 失败不退回 V1。
- 局部修正：提供 reportRef，加载 business-knowledge-repair；先诊断，只有实际证实知识失效才生成最小新 revision。非知识故障不修改配置。
- 知识管理：加载 business-knowledge-management，查询候选、历史、proof、影响及显式 promote/rollback/revoke。

在 OpenCode 使用的同一环境检查 `agent-browser --version` 与 `agent-browser skills get core`。0.45.0 的 SKILL.md 是索引。macOS 直接使用原生二进制时，若 core 返回 Skills directory not found，可在本次进程环境中将 `AGENT_BROWSER_SKILLS_DIR` 指向同版本 npm 包的 `agent-browser/skill-data` 目录。将探索 Workspace 放在重启后保留的目录，便于按原始字节复审核验。

## 2. 本地知识工具

使用项目安装目录，Workspace 仍遵循 BA_WORKSPACE 或既有默认位置，不把真实资产写进 Git。

| 命令（node scripts/business-project.mjs 后缀） | 用途 |
|---|---|
| workspace init / status | 初始化 / 检查本地 Workspace |
| knowledge discover SYSTEM BUSINESS [SELECTION_FILE] | 目标业务、公共资产、候选闭包和建议复用分类 |
| knowledge index SYSTEM KIND OFFSET LIMIT | 六类资产分页，默认50、最大100；仅摘要 |
| knowledge show SYSTEM KIND ID REVISION [HASH] | 精确修订完整内容；哈希/冲突检查 |
| knowledge schema NAME | 首次探索按名称查询纯 Schema 定义，按 $ref 继续查询。例如 businessAsset、businessData、writeBinding |
| knowledge template KIND | 兼容旧有的样例查询，空白探索使用 schema |
| knowledge put SYSTEM FILE | 不可变候选/经验 |
| knowledge validate SYSTEM BUSINESS SELECTION_FILE | 引用及语义 |
| knowledge compile SYSTEM BUSINESS SELECTION_FILE | 原编译器、planDigest、实际 stages |
| knowledge record-exploration SYSTEM REPORT_ID FILE | 原探索报告实际字节及 reportHash |
| knowledge seal-exploration SYSTEM REPORT_ID | 从实际本地 Agent 报告派生精确 evidence refs |
| knowledge inspect-candidate SYSTEM BUSINESS SPEC_FILE | 候选门禁、双摘要和 Manifest |
| knowledge inspect-stable SYSTEM BUSINESS | 核验稳定闭包和原证明 |
| knowledge diagnose SYSTEM REPORT_ID | 原 STOPPED 报告与失效知识定位 |
| knowledge diff SYSTEM KIND ID OLD_REV NEW_REV | 变更路径 |
| knowledge impact SYSTEM SELECTION_FILE | 受影响稳定业务 |
| knowledge catalog-history SYSTEM GENERATION | 查看不可变历史 Catalog，作为回滚选择依据 |
| knowledge catalog SYSTEM | 当前 generation、active、proof、revocation |
| knowledge promote SYSTEM SPEC_FILE | 显式生效 |
| knowledge rollback SYSTEM SPEC_FILE | 显式回退（要求当前环境实际再验证） |
| knowledge revoke-evidence SYSTEM SPEC_FILE | 精确撤销证据，原记录保留 |

selection 是精确 contentRef 数组，包含 kind/id/revision/contentHash；候选 spec 是 {"selection":[...],"evidence":[...]}，其中 evidenceRef 的 kind=experience。discover 的 proposedUsage 是计划而非实际探索数据。

## 3. 探索报告契约

必须在实际原生 CLI 操作和最终读回之后，根据真实观察整理报告。不可从预置 JSON 推导成功证据，不可为缺少观察的字段补写 VERIFIED，不得保存用户名、密码、验证码、真实原始快照、浏览器命令、明文输入、真实 URL。

报告字段：
- systemId、businessId（业务）或 authId（独立认证）、environment=test、executionMode=EXPLORATION 或 AGENT。
- 真实探索记录使用 evidenceClass=AGENT_OBSERVATION、provenance=OPENCODE_AGENT，且必须对应实际本地 Agent 操作及回读。固定原生测试驱动仅可记录 evidenceClass=NATIVE_TEST_DRIVER、provenance=NATIVE_TEST_DRIVER，不得通过正式探索准入。协议测试使用 PROTOCOL_FIXTURE 类型，仅在隔离单元测试直接调用中验证协议，普通 CLI 不提供 protocolOnly 开关。历史未分类经验仍可查询，不能作为正式准入证明。
- status=FORM_READY（业务）或 AUTHENTICATED/LOGGED_OUT（独立认证）；submissionAuthorized=false。业务须 login=VERIFIED、originalRowsUnchanged=true、listUnchanged=true；独立退出须 logout=VERIFIED。
- observedAt（ISO 时间）、实际 cliVersion、componentVersion、addressHash（SHA256 对 new URL(address).href 的 UTF-8 字节，不保存明文地址）、planDigest、knowledgeSources（原编译返回精确配置闭包）。
- 地址摘要可从 stdin 传入已核实的测试入口地址并计算，避免把 URL 当作字段值编码后产生另一份摘要。

  `node --input-type=module -e 'import { readFileSync } from "node:fs"; import { createHash } from "node:crypto"; const href = new URL(readFileSync(0, "utf8").trim()).href; console.log(createHash("sha256").update(href, "utf8").digest("hex"))'`

- cliCalls 为实际原生 CLI 调用次数；modelCalls 与 elapsedMs 无法可靠观测用 UNKNOWN。
- coverage 为 [{target:精确contentRef,parts:[{kind:asset},{kind:binding,id:字段ID},{kind:stage,id:阶段ID},{kind:happy-path}]}]；仅在实际有观察时声明对应部分。logout 只在实际独立退出报告中覆盖。
- fieldResults 为 [{id,result:"VERIFIED",method:"value|checked|text|titles|range",stage,cliCall,actualHash,expectedHash}]。stage 为业务知识中的最终回读 stage ID（非编译后 m2- 序号）；cliCall 为真实探索原生 CLI 调用序号，从1开始，batch 计一次。实际值和预期值按契约归一化后分别计算摘要，只有实际匹配才记录。code-name、集合等采用已经验证的比较规则。严禁以预期值替代真实读取值。knowledge compile 的 source 与 readbackMethods 输出供实际探索完成后核对；编译成功不证明实际观察。
- stageResults 为 [{id,result:"VERIFIED",observation:实际已观察的脱敏阶段证据,firstCliCall,lastCliCall}]，包括显式 final-readback。调用序号范围必须对应真实操作。只记录确实观察到的阶段；最终字段回读必须落在实际最终回读阶段的调用范围内。覆盖 happy-path 必须包含全部配置字段与业务阶段，且无 unresolved。
- usage 为 {reused:[contentRef...],discovered:[...],updated:[...],unresolved:[脱敏缺口...]}; 三类已使用引用互斥且覆盖实际闭包。共享 recipe 的证据不等同该业务 binding。
- 原报告通过 record-exploration 保存后，用 seal-exploration 生成互相独立的公共/业务 evidence。程序校验完整性、精确引用、摘要和覆盖，不具有独立证明报告确由某模型生成的能力。操作者必须如实保留实际 OpenCode 与原生 CLI 本地脱敏操作记录，使 report 中的序号、阶段和实际回读摘要可追溯；不能仅凭来源标签或 VERIFIED 判定真实自主探索通过。固定驱动与模拟协议记录不可标成 OPENCODE_AGENT。R68 新格式在 seal 与后续准入时均核对精确回读方法、最终阶段、序号和覆盖；旧格式证据须基于真实操作重新记录，禁止补写未经观察的成功字段。

DRAFT 有 gaps，STRUCTURE_VALID 仅结构可编译，READY_FOR_USER_CONFIRMATION 仅候选检查及 Manifest 固化，非实际运行。候选没有完整证据不得开始浏览器。

## 4. 候选与日常运行

node scripts/business-run.mjs inspect SYSTEM BUSINESS --candidate SPEC_FILE

显示 digest=admissionDigest、planDigest、字段、extraInputs、精确 stages。用户明确确认该摘要、测试地址及范围后，stdin JSON 一次性传入原执行器：

node scripts/business-run.mjs run SYSTEM BUSINESS --candidate

stdin：environment=test、address、credentials（本次值，不写文件）、businessData、confirmDigest=admissionDigest，可选 ignoreHttpsErrors。候选完整覆盖所有字段，包括适用可选字段；观察字段由程序回读，不作为写输入。正式运行由 Windows 原有 native discovery 发现 CLI，macOS 测试使用既有受控原生测试适配；不放宽原平台约束。模型不得在执行期间接管页面。

成功返回 FORM_READY、admissionStatus=DETERMINISTIC_VERIFIED、proof、reportRef、reportHash。原确定性报告由正式入口实际执行器生成，标为 DETERMINISTIC_RUNTIME，先落盘后计算实际字节摘要；核验真实 session/task、精确计划、阶段来源、最终字段回读方法及行保护指标。模拟 PROTOCOL_FIXTURE 仅用于隔离协议测试，正式 proof 拒绝该类型。失败/未知保留独立记录，不自动重试或生效。若报告持久化失败，显式 UNKNOWN，不冒充已取得证明。

稳定模式使用原普通 inspect/run。V2 稳定证明和原 Manifest、探索 evidence、确定性 proof 与报告均校验；候选存在不替代 V1。稳定 V2 不可用时不静默回退。正常输入可按原契约省略可选字段。

logout 只有实际独立 logout 探索证据和匹配会话报告才可运行，使用原 logout，候选会话加 --candidate，stdin 提供 environment、address、session、confirmDigest；失败不自动重复。其他情况下手工关闭专用测试会话。

## 5. 生效、修正及回滚

promote spec：{"generation":当前代数,"proofs":[{"businessId":"业务ID","admissionDigest":"已验证候选摘要","proof":精确evidenceRef}]}

先 impact 查看所有受影响业务。共享资产变化必须分别获得每个受影响业务的候选实际确定性成功 proof；仅修改独立 binding 不扩展无关业务。用户明确确认后才 promote。原子更新 Catalog，旧字节保存在 catalog-history，候选、经验和报告保持不可变。

rollback spec 另加 previousGeneration。旧 Manifest 需当前 generation 下重新候选实测，再提交新 proof；不是单纯信任历史成功。

revoke-evidence spec：{"generation":当前代数,"evidence":精确evidenceRef}。撤销后依赖该证据的 Manifest 停止准入；原记录保留。

失败时以 diagnose 输出的具体阶段、binding、组件、相关 page、依赖及分类为线索，实际核实后最小修订；diff 和 impact 不改任何资产。原 STOPPED 保留，修订前后均有精确 revision，完成全业务候选回归及明确 promote 后才恢复日常执行。非知识问题不自动修订。

## 6. 2026-12-21 最终使用状态

本轮 B 业务已完成真实探索、候选准入、确定性成功证明、正式生效、连续三次稳定运行、真实故障局部修正、共享知识负向门禁及回滚验证。当前交付工作副本第 5 代 Catalog 中：

- `register-a r6`，admissionDigest `59fe9f9e35dd5cb50e5d29361eaff9998335607662b0cd39bfcd7655d9b36239`。
- `register-b r4`，admissionDigest `457e048b5f618af492281e71b19affd4435154dbf88635054b7a78104ae8d93c`。
- A/B 共用 `code-name-select r2`、`business-center-page r2`；共享变化必须同时取得两个受影响业务的真实候选 proof。
- 本地合成 fixture 为原始 `Virtual code` 页面；故障变体及其局部修正证据仍保留，未覆盖旧报告。

日常执行仍使用原普通 `inspect/run` 入口，候选使用 `--candidate SPEC_FILE`。`inspect` 只展示摘要，用户确认摘要、地址和范围后才可传入 stdin 运行；正式运行保留原报告、哈希和 proof。失败不得自动重试，不自动切换 V1，不自动接管浏览器，不增加保存、提交或审批。

macOS 本机沙箱为 Chrome CDP 启动需要 `AGENT_BROWSER_ARGS=--no-sandbox`。项目执行器 environment 白名单故意不透传该变量；本轮仅在研发 wrapper 边界补回，未修改项目 `src`、`dist`、配置或全局设置。生产入口仍按原平台约束执行，不得把该研发适配写入正式路径。

最终本地回归与真实浏览器专项结果见 [20261221-final-regression.json](evidence/v036-m4/20261221-final-regression.json)。完整证据目录保留真实探索、候选、稳定、故障、局部修正、共享门禁、回滚及撤销记录。M4 可提交独立研发审核；Windows、公司私有模型、真实业务和默认跳过专项仍未验证。

## 7. 2026-12-22 R69/R70 使用状态

R69 后，探索报告封存新增 `observationFingerprint`。新封存证据把 `systemId`、`businessId`、`observedAt`、原生 CLI 次数、地址摘要、字段结果和阶段结果绑定为规范哈希；同一观察不得改绑到不同 `planDigest` 或不同 subject，否则返回 `KNOWLEDGE_EVIDENCE_REASSOCIATED`。旧证据没有该字段，继续按历史有效证据 grandfathered 复用；因此未变化知识不需要重新探索，而变化字段必须具备新的真实局部操作与回读证据。协议模拟证据仍不能通过正式候选、稳定、promote 或 rollback 入口。

后续定向修复新增 `observationContentFingerprint`：它不含 `observedAt`，专门用于检测同一批字段/阶段观察是否被改绑到不同 `planDigest` 或 subject；仅修改时间戳无法绕过该检查。原精确指纹和已封存报告的 `observedAt` 一致性仍分别校验。同一 `reportRef/reportHash` 的重复封存现在幂等，业务主体和公共主体证据组不会互相误判为重新关联。

最后一次定向整改对观察结果做规范化比较：`normalizeResults()` 对每个字段/阶段结果取规范哈希后排序，使数组排列顺序不再影响内容指纹；`observationContentFingerprint` 不再包含 `cliCalls`，仅抬高声明的 CLI 调用总次数不能伪造“新观察”。两类绕过（重排结果、虚增 CLI 次数）均被 `KNOWLEDGE_EVIDENCE_REASSOCIATED` 拒绝，并新增对应两项审核复现测试。含 `observedAt`/`cliCalls` 的精确 `observationFingerprint` 仍用于字节级绑定，历史证据、重复封存幂等、不可变资产和真实新观察准入均不受影响。该修复不改变第 6 代 Catalog，也不需要重新探索 A/B。

第 6 代 Catalog 为当前本地交付版本：

- `register-a r6`，admissionDigest `9b753f24041621b28a2340e4c845d0aec0cf394a17e1abc884e22b0527929aa4`。
- `register-b r5`，admissionDigest `49c8012f5f115fd88e9913be06cc07fcbd80d11c912aa4b4ec00d761f6b96759`。
- `code-name-select r2`、`plain-select r3`、`multi-select r2`、`option-select r3` 等共享组件的实际适用范围已随 A/B 局部证据重新关联；`code-name-select` 影响两业务，其余本轮变化组件按实际绑定影响 `register-b`。
- 第 6 代正式稳定入口 A/B 均已通过，见 [20261222-r69-a-stable.json](evidence/v036-m4/20261222-r69-a-stable.json) 与 [20261222-r69-b-stable.json](evidence/v036-m4/20261222-r69-b-stable.json)。

B 业务及 R69/R70 完整归档见 [20261222-b-runtime-evidence.zip](evidence/v036-m4/20261222-b-runtime-evidence.zip)，摘要见同目录 `.sha256` 文件；最终回归摘要见 [20261222-r70-final-regression.json](evidence/v036-m4/20261222-r70-final-regression.json)，R69 后续定向修复见 [20261222-r69-timestamp-reseal-fix.json](evidence/v036-m4/20261222-r69-timestamp-reseal-fix.json)，历史格式重复封存兼容性见 [20261222-r69-legacy-reseal-compatibility.json](evidence/v036-m4/20261222-r69-legacy-reseal-compatibility.json)，观察规范化最终整改见 [20261222-r69-audit-normalization.json](evidence/v036-m4/20261222-r69-audit-normalization.json)，最终收尾回归见 [20261222-r70d-final-regression.json](evidence/v036-m4/20261222-r70d-final-regression.json)。失败与负向证据均保留：A 首次 R69 `Insufficient Balance`、B `DROPDOWN_FOREIGN_OPEN` 故障注入、旧报告重新关联拒绝，以及 `r4` 在第 6 代隔离副本上两次回滚重验停止；最后两项不声称回滚成功。

日常执行入口和确认要求不变：普通 `inspect/run` 使用稳定版本，候选使用 `--candidate SPEC_FILE`；用户确认摘要、地址和范围后才运行。不得自动重试、接管浏览器、切换 V1 或增加保存/提交/审批能力。
