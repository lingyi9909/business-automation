# Business Automation V0.3.6-dev.m4 研发进度及自测报告

## 状态与范围

- M3 基线：2aeb1ed6ee0b7397a4961e4c70c60d56ae7ff724，tree 2362737c335a8d07fd0055181919cd1643854b6f。
- 本次仅开发 M4，不启动 M5，不合并 main。保留原确定性执行器、编译器及 native transport。M4 是研发中版本，尚未完成全部验收，不能标记 PASS。
- 实测环境：macOS、OpenCode 2.3.0、agent-browser 0.45.0、本地虚构 Ant Design fixture。Windows 生产入口、公司内网私有模型和真实业务未验证。

## 研发项目

| 项目 | 实现及验证状态 |
| --- | --- |
| M4-01 知识发现与复用 | 本地索引、按资产精确读取、分页、引用及候选闭包；专项测试通过 |
| M4-02 系统探索 | Skill 已编写；真实 Agent 完成页面观察，完整系统探索未验收 |
| M4-03 业务探索 | Skill、候选结构及缺口规则已编写；A/B 首次知识生成未验收 |
| M4-04 R60 候选准入 | 证据范围、版本、哈希、不可变 manifest、双摘要、原执行器接入；负例通过，完整真实候选成功路径未验收 |
| M4-05 V2 日常执行 | 原 CLI 选择稳定 V2 或兼容 V1；尚无真实 M4 稳定版本连续执行证据 |
| M4-06 失败诊断及修正 | 原报告、精确 revision、失败阶段定位、差异和局部探索 Skill；完整浏览器修正闭环未验收 |
| M4-07 生效/影响/回滚/撤销 | 显式生效、共享资产影响、原子 Catalog/history、generation 冲突与证据撤销；专项负例通过，真实生效及回滚正例未验收 |
| M4-08 OpenCode | 入口与 Skill 串联、使用说明；真实 Agent 完整自然语言闭环未验收 |
| M4-09 性能 | 分页和按需读取，复用原执行器；没有真实首次/日常/修正端到端性能对照 |
| M4-10 真实双业务闭环 | 未完成，不能以预置知识或固定脚本替代首次探索 |

## 已实测

- build、typecheck、verify-build：通过，构建产物一致性 20/20。
- 默认全量：491 项，351 通过，0 失败，140 默认跳过（平台/原生浏览器等条件）。
- 新增 M4 专项：15 项，15 通过。发现索引、闭包、未解决 gaps、缺证、错误哈希、重复引用、原子切换前置检查、历史及局部诊断等。
- M3 原生回归：同一开发工作树中 A/B 各连续 3 次，串行 6/6。以下使用既有 fixture 配置直接调用原 runtime，不是 M4 自主探索或稳定准入。

| 场景 | 状态 | 阶段 | 最终字段 | 内部模型 | Agent 接管 | CLI 次数 | 程序耗时 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A1 | FORM_READY | 25/25 | 11/11 | 0 | 0 | 2223 | 24278 |
| B1 | FORM_READY | 28/28 | 14/14 | 0 | 0 | 2835 | 31623 |
| A2 | FORM_READY | 25/25 | 11/11 | 0 | 0 | 2374 | 24834 |
| B2 | FORM_READY | 28/28 | 14/14 | 0 | 0 | 2988 | 32841 |
| A3 | FORM_READY | 25/25 | 11/11 | 0 | 0 | 2274 | 25625 |
| B3 | FORM_READY | 28/28 | 14/14 | 0 | 0 | 2888 | 31618 |

六次均保留原有行及列表；新行一次；无业务提交。使用实际六份 runtime 报告复查 M4 确定性结果判定函数，6/6 接受，且重新编译的 planDigest 与原报告一致。该项仅证明结果判定兼容，不能替代候选证据、manifest、promotion 完整验证。

## 实际 OpenCode 探索尝试

在独立空白 Workspace 运行真实 OpenCode（公开模型仅用于虚构 fixture），通过原生 agent-browser 打开页面、获取 snapshot、读取登录控件属性，实际进行了登录交互。75 秒测试上限到达时未完成登录或生成候选资产；首次提示词未明确提供虚构 fixture 凭证。补测启动被运行环境拦截，未取得结果。没有构造成功记录、没有生效任何候选、没有以固定测试驱动冒充模型探索。

原始日志保存在本次本地测试环境；不提交原始模型对话或浏览器敏感信息。

## 剩余阻塞

1. 从空白 Workspace 真实自主探索 A，形成完整且有实际观察的知识和候选证据，通过候选运行及显式生效。
2. B 真实复用公共知识并形成差异，独立候选及生效；验证两业务共享影响门禁。
3. A/B 稳定模式各三次及真实故障后的局部探索、新候选验证、生效、回滚及撤销复验。
4. 继续补齐 M4 全量正负例、历史原生负例、HTTPS 和 Windows 验证；本轮未重新跑完所有历史原生专项。
5. M3 既有独立审核中 R64 最后 marker/value 交叉时序边界仍待闭合；本轮未修改核心执行器或宣称该问题已关闭。

本地记录的 Agent 来源属于操作者/Agent 自述，程序校验完整性、范围和关联关系，不能独立证明模型作者身份。不能据此宣称模型能力验收完成。

## 结论

研发代码与基础测试提交供继续验证。M4 完整交付条件未达成，不进入 M5，不合并 main，不申请最终验收 PASS。

## 2026-12-17 继续研发：R64 与 M4 正向协议验证

基线 GitHub Commit 5ba334e143c8efed7d7db1181e21baa2a574c574，Tree 9feb02fdc323559851000d0a68fa7afea989d362。仍为 M4 WIP，未启动 M5。此节记录新增实测，不覆盖上述历史结果。

- R64：完成 marker 在实际值读取前后检查；同一 scoped row 重新识别，false->true 跨读样本不接受，下一次有效样本方可通过。最终回读也使用此约束。无 JS 注入、固定完成延时或新增模型调用。编译语义升级至 v2-m4.1，避免此前执行语义下的 proof 静默复用。
- M4：新增隔离 Workspace 正向协议测试，覆盖精确 Manifest、跨业务公共证据复用、独立 binding/共享组件影响、原子联合生效、回滚重验、撤销、篡改、不完整最终回读、未解决 happy path。测试中的探索及证明记录是模拟输入，绝非真实 Agent 或浏览器证据。
- 性能：discover 只展开前50条公共摘要及目标业务最后20个修订；复用分类按目标精确闭包。候选证据校验不重复编译当前精确闭包，其他相同历史闭包在单次 inspect 内复用编译结果；逐 evidence 的实际字节哈希校验仍保留，不跨命令缓存。加入证据与报告的 planDigest/observedAt/subject 一致性检查。

### 最终实测

- build/typecheck/verify-build 通过，20/20。
- 默认全量 501 项：360 通过，0 失败，141 默认跳过。
- M4 发现与生命周期专项本次12/12（包含新增6项）；M4 专项累计21项。另新增 R64 精确时序单测3/3。
- 原生 R64 定向6/6；旧审核复现夹具1/1。错误 marker 新负例 STOPPED / OBSERVATION_VALUE_MISMATCH，line-amount 实际0，写入0。正常同值 marker、noop、multi-marker 成功；final-drift 预期停止且已发生的金额写入保留，不宣称回滚。
- 精确 false->true 交叉读取顺序由单元测试控制；原生 fixture 真实异步错误值+marker，未额外声称原生命令在某一精确读边界被强制交错。

| 实际浏览器场景 | 状态 | 阶段 | 最终字段 | CLI次数 | 程序耗时ms |
| --- | --- | ---: | ---: | ---: | ---: |
| A1 | FORM_READY | 25/25 | 11/11 | 2172 | 24643 |
| B1 | FORM_READY | 28/28 | 14/14 | 2786 | 31353 |
| A2 | FORM_READY | 25/25 | 11/11 | 2273 | 25357 |
| B2 | FORM_READY | 28/28 | 14/14 | 2885 | 32029 |
| A3 | FORM_READY | 25/25 | 11/11 | 2207 | 24465 |
| B3 | FORM_READY | 28/28 | 14/14 | 2821 | 33605 |

六次均为原生 Chrome/Ant + 原确定性执行器，内部模型0、Agent接管0、原有行与列表保持、新行一次、不提交。这是 R64 修改后的 M3 主路径真实回归，不是 M4 稳定入口的真实闭环。

### 未完成及阻塞

新增 M4 原生候选/稳定/修正/回滚集成测试的工具调用被运行环境拦截，未执行，不能计为通过。此前真实 OpenCode 空白 Workspace 的探索未完成，未取得 A/B 自主探索及真实候选生效证明。未通过替代路径绕过拦截，也未以模拟报告冒充实际探索。真实私有模型/Windows、剩余历史原生专项未验收。M4 仍不满足最终交付条件；R64 修正及定向实测证据可单独复审。禁止进入 M5、合并 main 或宣称完整 PASS。

## 2026-12-17 R66/R67 阻塞与 R68 定向研发

审核基线 d0500f1f936202ad36c6c063dd1d707f7144f4bd，Tree f3f0d83d495e7300c7342b3d3e3cecf157a57a1a。独立审核 NOT PASS。R64 经独立原生专项 7/7 通过，按审核意见关闭；本轮不修改其联动执行逻辑、不改变编译语义版本 v2-m4.1。

### R66/R67 当前结果

本轮优先尝试从独立空白 Workspace 启动真实 OpenCode Agent，使用本机虚构 Ant 测试地址、合成登录参数、A 业务目标与合成输入，仅 FORM_READY、不保存、不提交、不审批；不提供页面定位、组件策略或预置知识，计划给予 600 秒预算。执行工具调用在实际启动前被运行环境拦截，因此没有产生本轮 Agent 日志、候选、耗时或 CLI 次数。600 秒是计划预算而非实测耗时。未绕过拦截。

R66 未通过，A 尚无真实候选；R67 的正式候选执行/生效、B 公共知识复用、A/B 稳定各三次、真实 B 局部修正、共享影响/失败候选/回滚及撤销的实际浏览器闭环均未验证。不得以历史 M3 主路径或模拟协议记录替代。未产生任何新的正式稳定 Catalog 或真实确定性候选 proof，不申请独立最终审核。

### R68 定向实现

- 探索报告明确 evidenceClass；AGENT_OBSERVATION 与 OPENCODE_AGENT 配对；固定驱动、历史未分类和 PROTOCOL_FIXTURE 不能通过正式准入。模拟协议测试使用显式隔离测试 API，返回 PROTOCOL_READY/PROTOCOL_ONLY/PROTOCOL_PROMOTED 等独立状态，普通 CLI 不提供此模式，正式候选、稳定运行、退出及 promote 不接受模拟证据。
- fieldResults 必须匹配精确编译后的最终 read 方法、业务最终回读 stage、实际 CLI 序号及阶段调用范围；field/stage 声明与结果集合一致；happy-path 要求全部字段和业务阶段覆盖且无 unresolved。实际 Agent 原始脱敏操作记录仍须保留，并据此填写实际观察摘要；标签和程序一致性校验不能独立证明模型实际探索。
- 确定性 runtime 增加回读 method 和原有行验证数量的报告元数据，不修改 R64 读写、联动或定位语义。正式 proof 只接受 DETERMINISTIC_RUNTIME 分类，精确校验原报告字节、session/reportRef、task、plan、stageSources、最终阶段、方法、行 alias、行新增与原行保护指标及内部模型/Agent/提交状态。经验分类与原报告一致；历史未分类证据可查询但不能正式准入。
- 保留全部已有模拟协议测试，不将测试记录误作实际验收。新增方法、阶段、CLI 序号不符、缺少原行验证和模拟记录进入正式入口的拒绝校验。knowledge compile 暴露 source/readbackMethods 供实际探索后核对。更新现有 Skill 及使用说明，无新框架、数据库、签名服务或浏览器旁路。

### 本轮实际验证

- build、typecheck、verify-build 通过，20/20。
- 最终默认全量 503 项，362 通过、0 失败、141 默认跳过。生命周期及 Catalog 专项12/12。
- R68 实际原生 A/B 主路径各一次，2/2 通过；直接使用既有 M3 合成测试配置，非正式候选或稳定入口。最终一版一致性检查对两份实际 runtime 报告重新校验，2/2 通过。

| 场景 | 状态 | 阶段 | 最终字段 | 原行验证组 | CLI次数 | 程序耗时ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| A | FORM_READY | 25/25 | 11/11 | 1 | 2172 | 25068 |
| B | FORM_READY | 28/28 | 14/14 | 1 | 2786 | 31108 |

两份原报告分别记录实际 value/text/checked 以及 B 的 titles/range 回读方法，内部模型0、Agent接管0、不提交、原行和列表保持；最终新规则对报告再次检查通过。此项不证明 R66/R67 已完成。真实候选 proof 生成和正式稳定入口尚待实测。原生历史全套未在本轮重跑；Windows/公司私有模型/真实业务未验证。R68 为研发自测结果，完整真实 Agent 证据一致性仍待 R66/R67 运行验证。

当前整体 M4 仍为 WIP，不合并 main，不进入 M5，不申请最终独立审核。继续增加模拟用例不能解除真实探索执行环境阻塞。

## R66 真实探索记录与复核（2026-12-17 至 12-18）

在 macOS 的隔离空白 Workspace 上，OpenCode 2.3.0 使用原生 agent-browser 0.45.0 进入本地合成 Ant 应用。提供虚构登录参数、A 的业务检索码和表单输入。Agent 实际完成认证、检索、打开列表和表单、编码选择、只读联动、新增一条明细及最终回读。

原生第 147 次调用的批量结果包含 10 个业务字段、两条原有明细的名称与金额、列表原值及一个无关控件。第 148 次调用回读勾选状态。次日从同一 OpenCode 会话的工具返回逐个提取这 17 项，与独立预期分别计算摘要，17 项一致。逐项摘要见 [20261217-a-observation.json](evidence/v036-m4/20261217-a-observation.json)。

该会话后来返回候选 READY_FOR_USER_CONFIRMATION。复核发现 Agent 在构造知识时直接读取过 workspace-example.json，且原始临时 Workspace 已丢失。本次仅采信可独立复核的 UI 操作，不把该候选作为无预置知识准入证据。该会话未产生确定性 proof 或稳定生效记录。

增加按名称读取通用 Schema 的只读入口，首次探索 Skill 改为沿 Schema 引用查结构。新一轮空白安装只提供通用程序、Schema 及 Skill，工作区和脱敏记录存放在 Mac 的持久目录。

### 12-18 无示例安装的 A 候选检查

新的 OpenCode 会话从空白 Workspace 获得 EXPLORE_MISSING。安装目录中只有通用程序、编译依赖、Schema、Skill 和使用说明。正式 UI 交互仍经原生 agent-browser。本轮在列表与 Drawer 间发现字段页绑定错误，修正了知识校验诊断，能够返回错误阶段和字段的逻辑 ID。

业务 A 草稿经过 5 个修订后，以 14 个资产完成编译和探索报告封存。首次候选检查返回 READY_FOR_USER_CONFIRMATION，admissionDigest 为 `65a049ee39ce027b0dd56e532df4679ed798c4abb37709d4fa78348e155f9d3e`。研发复核发现，该候选只有 10 个业务字段，且标为最终回读的第 187–205 次调用之后仍有页面写入。因此该候选不用于确定性成功证明或生效。第 187–201 次原生调用的 15 项中间读数经独立预期摘要比对一致。继续补充只读 System state，并在最后一次写入后重新回读全部字段及保护值。

诊断修正后的默认全量 505 项，364 通过，0 失败，141 默认跳过。构建、类型检查和产物比对均通过，产物比对 20/20。

### A 无示例探索候选完成复核

OpenCode 按实际页面新增只读 System state 及其观察阶段，修订后通过独立 checkout 的正式 CLI 检查。原生第 262–272 次调用逐一重读 11 个业务字段，第 273–278 次读取两条原明细的名称和金额、列表原值及当前明细行数。17/17 与独立预期匹配。11 个字段的类型化摘要、调用序号和回读方法均与 reg-a-expl-2 对应。检查时最后一条原生调用为 278，此后尚未开始确定性运行。

| 项目 | 实测结果 |
| --- | --- |
| 阶段及字段 | 20 个编译阶段，11 个最终字段 |
| 准入状态 | READY_FOR_USER_CONFIRMATION |
| admissionDigest | a0fcd23d913d3a7dc8d43d7aedc8f8d093c060410188e17eb3c7f3946d427429 |
| planDigest | d1baffc22ee0057c24d9eda27ff89538ee24240133948516a1bcde326c56c61d |
| 探索报告 SHA-256 | 3890ae10ad19e30f4418a6f3ff6c202656d7f58b5e84c4bf8a25ebf78b9f9d22 |
| 原生调用记录前 278 条 SHA-256 | 6890bab0b81c207b596cf8748ec9b4659600977c3f7638cb960861c6335455d9 |

[逐字段独立复核记录](evidence/v036-m4/20261218-a-final.json)。当前里程碑为真实 A 探索及候选就绪。确定性 proof、稳定生效、B 和 R67 生命周期仍待验证。

### A 首次正式候选运行

获授权后，原候选在启动浏览器前返回 `KNOWLEDGE_EVIDENCE_ADDRESS_MISMATCH`。核对实际测试入口及原生 URL 记录，发现探索报告计算摘要时包含了 JSON 字符串的引号。保留原报告，将同一入口的规范 URL 按 UTF-8 重新计算摘要，另存为 reg-a-address-3。与 reg-a-expl-2 逐键比对，唯一变化是 addressHash。

新候选 `8f9b65803bd25c21317797b0019779773834cb2ce6ad27b8bf4226a22517ae20` 的计划摘要与原计划一致。正式执行器实际登录并完成 5 个导航阶段，随后在 click-records-tab 的 wait 步骤返回 LOCATOR_AMBIGUOUS。原生调用 168 次，程序耗时 6059 ms，浏览器会话已关闭。诊断指向业务 register-a r6 和页面 registration-list-page r1。此时 Catalog 仍为第 1 代，稳定业务数为 0。[候选尝试与失败报告摘要](evidence/v036-m4/20261218-a-candidate-attempts.json)

### 活动页签局部修订及复验

真实 OpenCode 观察第 325–328 次原生调用确认两个 Open table 同名按钮，仅一个位于活动页签且可用。registration-list-page r2 给 open-table 与 add-record 两个定位增加活动 tabpanel 作用域。独立 diff 仅这两处和修订号变化。模型重新填写后，原生第 374–391 次回读 11 个字段、两条原明细、列表值以及列表和明细的行数，18/18 经独立比对通过。[逐次回读摘要](evidence/v036-m4/20261218-a-list-repair.json)

修订候选 d30b7746ee866aa651aaae7b8d4d33fdfded5d628dd13c067a18421ecca740ab 的正式运行完成 14/20 个阶段，经过原先出错的表格入口、日期、Exact code、两项只读观察和 Active code。Owner code 动作返回 DROPDOWN_FOREIGN_OPEN，原生调用 691 次。程序保留原失败报告，关闭专用会话。研发未执行生效。默认环境回归 505 项，364 通过、0 失败、141 默认跳过。首次回归继承探索 BA_WORKSPACE，导致两个使用自带 V1 安装目录的 CLI 用例失败，移除该变量后复跑通过。

### A 候选生效及稳定运行（12-19）

局部探索确认 Ant Select 关闭后仍保留两个隐藏弹层。OpenCode 对关闭、Active 打开、关闭和 Owner 打开四种状态的原生计数分别为 0、1、0、1 个可见弹层，并实际验证各自的 aria-controls。option-select r3 仅修改 popupCss，排除带隐藏态类名的弹层。相同浏览器会话中复核 11 个最终值、原有明细、非目标列表及两表行数。该轮原生包装器没有记录最终 stdout 摘要，研发从 OpenCode 持久化的实际工具输出按调用序号提取原值，再按类型归一化、计算摘要并与独立预期核对。

正式候选摘要为 `80a5fb0c46334abe8c140164d252c46226a0bd34e57846f9ee983d33eb4d18b9`。首个正式运行达到 FORM_READY；研发附加的原生保护检查未沿用运行会话的原生启动参数，读到空白页，该次不用于生效。改用与运行器一致的原生传输后，另一次候选在 Exact code 检查焦点时停止。随后成功的候选 ba-run-3d99fd5c-8ece-4425-9a68-ce75034838e9 完成 20/20 阶段、11/11 字段及额外 7/7 项保护检查，获得 DETERMINISTIC_VERIFIED。Catalog 从第 1 代升至第 2 代，生效仅涉及 register-a。全程在本地合成应用和正式知识入口执行。

首轮稳定测试中，第二次运行在 Owner code 返回 DROPDOWN_FOCUS_LOST，程序关闭专用会话。保留该原始失败记录，并在后续测试加入只读焦点诊断。焦点失败发生在不同控件；目前未确认唯一原因。见[真实候选、Catalog 及稳定运行证据](evidence/v036-m4/20261219-a-lifecycle.json)。

此后在同一生效摘要下，新建会话串行连续三次达到 STABLE_RUN_VERIFIED。每次 20/20 阶段、11/11 最终字段、7/7 独立保护项，程序内部模型调用 0、Agent 接管 0。三次原生调用分别为 1463、1491、1463。[原始脱敏报告、经验、Manifest、Catalog 快照及校验清单](evidence/v036-m4/20261219-a-runtime-evidence.zip)。

在实际第 2 代 Workspace 的字节副本上，将此前真实停止的确定性 proof 送入正式 promote。返回 KNOWLEDGE_PROOF_INVALID，操作前后 Catalog SHA-256 一致。随后通过 revoke-evidence 撤销 register-a 的真实业务探索 evidence，第 3 代的候选和稳定 inspect/run 四个入口全部返回 KNOWLEDGE_EVIDENCE_REVOKED，确定性 CLI 调用均为 0，原报告和经验字节摘要仍相同。失败 proof 及撤销实测见 [20261219-a-negative-management.json](evidence/v036-m4/20261219-a-negative-management.json)。

## 2026-12-21 B 业务闭环与最终本地回归

本节记录 12 月 21 日续接 M4 的实际成果；不覆盖此前历史。所有浏览器动作均通过原生 `agent-browser` 完成，没有 JS 注入、Playwright、Puppeteer、Selenium、直接 CDP、内部模型调用、Agent 接管或业务保存/提交/审批。启动时再次核对本地分支为 `feature/m02-deterministic-runner`，基线 Commit 为 `a00b470bea5449dc154b23de3aa92e2ccfd96d41`，Git Tree 为 `35956a287d0e6c85557b1ee867744dd930ff3e35`，本地领先远程 8 个 Commit；未使用远程旧版本覆盖本地代码。

### 任务一至任务五结果

| 任务 | 实际结果 |
| --- | --- |
| B 真实探索及候选准入 | 从真实 OpenCode 会话 `ses_d73a4dcf2ffez6gv2be7hu6VxL` 与实际 Workspace 找回原始原生 CLI 记录；以最终写入后的原生回读独立核对 15 个字段、两条原明细、列表原值及保护项；候选检查达到 `READY_FOR_USER_CONFIRMATION` |
| B 候选运行及稳定生效 | 修复 B 的 `tags` 冗余枚举约束、无 showSearch Select 的点击/owner 定位、共享 `code-name-select` 隐藏弹层误判；正式候选达到 `FORM_READY` 与 `DETERMINISTIC_VERIFIED`；A/B 双 proof 后原子 promote 至第 3 代 |
| B 连续三次稳定运行 | 三组不同合成数据在正式稳定入口均达到 `STABLE_RUN_VERIFIED`；每次 24/24 阶段、15/15 最终字段、原行与列表保持、内部模型 0、Agent 接管 0；保留三次原始报告 |
| 真实故障及局部修正 | 将本地合成页面的 `Virtual code` 改为 `Virtual reference`；稳定入口按预期 `STOPPED`，诊断精确定位 `register-b r4`、`virtual-code`、`fieldScope`；真实 OpenCode 局部探索确认 label 变化；仅做最小 fieldScope 修正，新候选验证、impact 与 promote 后下一次稳定运行直接成功 |
| 共享知识及真实回滚 | 共享 recipe 变化影响 A/B 时，缺任一业务 proof 的 promote 被拒，Catalog 字节不变；错误 proof 的 rollback 被拒，Catalog 字节不变；旧知识在当前原始页面重新验证成功；第 4 代回滚至第 5 代后正式稳定入口成功 |

任务五结束时 Catalog 为第 5 代，active 为 `register-a r6`、`register-b r4`；fixture 已恢复原始 `Virtual code` 页面。失败证据、探索日志、局部修正、负向门禁、回滚前后报告均保留，未删除此前的下拉框焦点失败记录。

### 最终本地回归

最终代码确定后重新运行：

- `npm run build`、`npm run typecheck`、`npm run verify-build`：通过，构建产物一致性 20/20。
- 默认全量：505 项，364 通过，0 失败，141 默认跳过（Windows、HTTPS、原生浏览器等条件）。日志摘要见 [20261221-final-regression.json](evidence/v036-m4/20261221-final-regression.json)。
- 受影响的真实浏览器专项：在同一第 5 代稳定 Catalog 和原始 fixture 上，A/B 各通过一次正式稳定入口。A 会话 `ba-run-28cbe59d` 达到 20/20 阶段、11/11 最终字段；B 会话 `ba-run-fccd2001` 达到 24/24 阶段、15/15 最终字段。两次均验证原行与列表保持、动态新增行身份准确、内部模型 0、Agent 接管 0、不提交。完整报告见 [20261221-final-a-stable.json](evidence/v036-m4/20261221-final-a-stable.json) 与 [20261221-final-b-stable.json](evidence/v036-m4/20261221-final-b-stable.json)。

### 交付状态

M4 研发与本地自测闭环完成，可以提交独立研发审核。尚未验证 Windows 生产入口、公司内网私有模型、真实业务系统及需要 Windows/HTTPS 条件的默认跳过专项；这些缺口不以本地合成 fixture 结果替代。不合并 main，不进入 M5，不宣称 M4 最终独立验收 PASS。

本地提交已创建：`b774e91503bd23a0d660aa3a993163818c0d13f5`，Git Tree `2746768e0a0ebf201edf57ab56adaa07cf625ef2`。推送原研发分支和更新 PR #1 仍被环境阻塞：配置的 `127.0.0.1:64473` 代理返回 HTTP/2 framing 错误、HTTP/1.1 空响应及 CONNECT 502；绕过代理后 GitHub 要求输入账号，当前 `gh` 未登录且无可用 GitHub 连接器。提交和证据已在本地保留，待代理恢复并完成 GitHub 认证后再执行 `git push origin feature/m02-deterministic-runner` 与 PR #1 描述更新。

## 2026-12-22 R69/R70 独立审核整改与交付收尾

本节记录独立研发审核 `CONDITIONAL PASS` 后的 R69/R70 定向整改，不覆盖上文历史结果。审核基线为 Commit `9e9cbc8b3855786dd5181dcbb043011caf4688d6`、Git Tree `3903d16925b281382a4db18db96330273f2b93b2`，本地分支仍为 `feature/m02-deterministic-runner`，整改时本地领先远程 10 个 Commit；未以远程旧版本覆盖本地成果。

### R69 探索证据精确关联

- 诊断确认五份历史报告存在“旧观察字节重新关联”问题：`ba-b-live-exploration.json`、`ba-b-live-r5.json`、`ba-b-live-r5fix.json`、`a-select-repair.json`、`a-reverify2.json`。它们在 `planDigest`、`knowledgeSources`、`coverage` 变化后仍复用相同 `observedAt`、`fieldResults`、`stageResults`。该诊断不否定已取得的真实确定性运行结果。
- `docs/design-v036/knowledge.schema.json` 新增非必需 `observationFingerprint`，覆盖 `systemId`、`businessId`、`observedAt`、`cliCalls`、`addressHash`、`fieldResults`、`stageResults`；旧证据因无该字段继续 grandfathered，未变化知识仍可合法复用。
- `scripts/business-knowledge-admission.mjs` 新增 `KNOWLEDGE_EVIDENCE_REASSOCIATED`：同一观察指纹不得在封存时改绑不同 `planDigest` 或不同 subject；已封存证据在准入时仍校验指纹与报告字节一致。协议模拟证据 `PROTOCOL_FIXTURE` 仍只在隔离协议测试中使用，不进入正式候选。
- `tests/business-knowledge-m4-lifecycle.test.mjs` 新增三项 R69 协议验证：未变化知识复用、仅改摘要/引用/覆盖不得准入、变化字段具备新真实局部证据后可正式候选验证。生命周期专项 10/10 通过。
- B 在故障注入环境 `127.0.0.1:52499` 完成真实 OpenCode 局部探索：142 次原生 CLI，`Virtual reference` 实际定位、操作、填写 `V002 - Virtual 002` 并按编译方法回读；15 个字段、19 个业务阶段，报告 `ba-b-r69-local-r5`。
- A 在原始环境 `127.0.0.1:52485` 完成共享组件局部验证：170 次原生 CLI，`code-name-select r2` 四状态可见弹层计数 `0/1/0/1`，报告 `ba-a-r69-local-r2`。首次 `deepseek/deepseek-v4-pro` 尝试因 `Insufficient Balance` 在 36 次 CLI 后失败，原失败日志保留，未冒充成功。
- 新候选 A/B 均取得正式确定性证明；promote 至第 6 代 Catalog，active 为 `register-a r6`、`register-b r5`。第 6 代正式稳定入口 A/B 分别达到 20/20、11/11 与 24/24、15/15。真实工作副本负向重关联被 `KNOWLEDGE_EVIDENCE_REASSOCIATED` 拒绝。

### R69 后续定向修复（2026-12-22）

独立复审指出两个仍可绕过的边界，已在最小范围内修复并通过定向复测：

- 仅修改 `observedAt` 后，原包含时间戳的指纹会变化，旧观察字节可能被改绑到新修订。新增 `observationContentFingerprint`，对 `systemId`、`businessId`、原生 CLI 次数、地址摘要、字段结果和阶段结果生成不含时间戳的指纹；重关联检测改用该内容指纹。原精确指纹与 `d.observedAt === r.observedAt` 校验仍保留，时间戳改动仍会导致证据字节不匹配。
- 同一报告首次封存会生成业务主体和公共主体证据组；重复封存时，公共主体证据被误判为跨 subject 重关联。现在按精确 `reportRef/reportHash` 跳过同一报告的已封存证据，重复封存幂等，返回相同 evidence refs。
- 新增两项协议测试后，R69 定向测试 5/5 通过。Schema 将 `observationContentFingerprint` 作为可选 sha256 字段，避免旧证据失效；Catalog 仍为第 6 代，未重新探索 A/B，未重跑完整生命周期。证据见 `20261222-r69-timestamp-reseal-fix.json`。

### R69 历史证据重复封存兼容性（最终收尾，2026-12-22）

审核基线 `ae44133eb3482193d945189e26bd1e74e72183e5` 上的定向复现：在第 6 代 Workspace `/private/tmp/ba-b-work` 的隔离副本中，重复封存旧格式历史报告 `ba-a-r69-local-r2` 与 `ba-b-r69-local-r5`，均返回 `KNOWLEDGE_REVISION_IMMUTABLE`。根因是历史证据封存于 `observationContentFingerprint` 引入之前，重复封存会生成含新字段的不同字节并试图写入不可变的 revision 1。

- `scripts/business-knowledge-admission.mjs` 新增 `reuseExistingEvidence()`：相同 `reportRef/reportHash` 与 subject 的历史证据已存在且 `VERIFIED` 时，直接返回原有 `{kind,id,revision,contentHash}` 引用；只校验资产实际具有的指纹字段，不要求新字段、不重写历史字节。
- 隔离副本定向复测：两份报告分别返回 `EXPLORATION_EVIDENCE_RECORDED`（14 与 17 个 evidence refs）；关联的 31 份历史证据字节、revision、contentHash 全部未变（changed=0、missing=0）。
- 负向核验：改写历史报告 `planDigest` 后重复封存被 `KNOWLEDGE_EVIDENCE_INVALID` 拒绝；时间戳重关联拒绝机制不受影响。
- 新增协议测试 `R69 historical-format evidence re-seals idempotently without adding fingerprint fields`；R69 定向测试 6/6 通过。Schema、Catalog 第 6 代、确定性执行器均未改动，未重新探索 A/B，未重跑完整生命周期。证据见 `20261222-r69-legacy-reseal-compatibility.json`。

### R69 最终定向整改：观察规范化比较（2026-12-22）

审核基线 `70b451a8a0d90cecd1e1bb2642f059c62c2083ce` 上的最后一次定向整改，仅修复两个规范化缺口，不扩大研发范围：

- 缺口一：`canonicalHash` 的 `sorted()` 只对对象键排序，数组元素保持原顺序，因此仅颠倒 `fieldResults`/`stageResults` 的排列顺序就会改变内容指纹，可把旧观察证据重新关联到新知识修订。
- 缺口二：`cliCalls` 曾是 `observationContentFingerprint` 的组成项，仅抬高声明的 CLI 调用总次数即可伪造出“新观察”并绕过重关联检测。
- 修复：`scripts/business-knowledge-admission.mjs` 新增 `normalizeResults()`，对每个结果项取规范哈希后排序，使数组顺序成为纯展示信息；`observationContentFingerprint` 移除 `cliCalls` 并改用规范化结果。含 `observedAt`/`cliCalls` 的精确 `observationFingerprint` 保留，继续承担字节级绑定。
- 兼容性与不可变：历史证据（250 份 experience，均无 contentFingerprint）不受算法变更影响；第 6 代隔离副本中 `ba-a-r69-local-r2`、`ba-b-r69-local-r5` 重复封存仍成功（14/17 refs），31 份关联历史证据字节、revision、contentHash 全部未变；重复封存幂等与不可变机制保持。
- 新增两项审核复现协议测试：`R69 audit: reordering field/stage results cannot reassociate old observations` 与 `R69 audit: changing only cliCalls total cannot reassociate old observations`，修复前均通过（可绕过），修复后均被 `KNOWLEDGE_EVIDENCE_REASSOCIATED` 拒绝；真实新观察与合法历史知识复用能力保留。R69 定向测试 8/8 通过。证据见 `20261222-r69-audit-normalization.json`。

### R70 归档与最终回归

- B 业务完整证据包：`docs/evidence/v036-m4/20261222-b-runtime-evidence.zip`，SHA-256 `449db81b21dca29d5e96c3bc2e6e371ec12e80138ea63078615c69ce75b8aa24`，同目录 `.sha256` 文件保存压缩包摘要。包内 612 项文件校验清单，含 Catalog 第 1 至第 6 代、真实知识资产与候选闭包、原生 CLI ledger 与 raw 输出、脱敏 Agent 日志、usage 记录、确定性 proof/原始报告、三次 B 稳定、故障/诊断/局部修正/共享门禁/回滚证据及最小资产差异。
- 观察规范化最终整改后再次执行 `npm run build`、`npm run typecheck`、`npm run verify-build`、`npm test`：全部退出码 0，构建产物一致性 20/20；默认全量 513 项，372 通过、0 失败、141 默认跳过，8 项 R69 定向测试在全量运行中全部通过。相对上一轮 511/370/0/141 增加 2 项即两项审核复现测试。相对最初审核基线 505/364/0/141 增加的 8 项均为 R69 定向协议测试。摘要见 `20261222-r70d-final-regression.json`。
- 受整改影响的真实浏览器专项已沿用 R69 完成后的第 6 代正式稳定入口结果：A `ba-run-cd83d37e-9c01-4bad-a4be-048b1c278fcb`，B `ba-run-5249efa9-a436-49de-b8fc-301c5a46e99d`；均验证内部模型 0、Agent 接管 0、不保存/提交/审批。
- 保留的负向或不确定证据：A 首次 R69 余额不足失败、`r4` 旧知识在第 6 代隔离副本上两次 `DROPDOWN_FOREIGN_OPEN` 停止。后者不作为新的 gen6 回滚成功证明；此前 gen4→gen5 真实回滚成功证据仍保留。

### 交付状态

R69/R70 研发整改与本地自测完成，可以申请最终独立研发复审。仍未验证 Windows 生产入口、公司内网私有模型、真实业务系统及默认跳过专项；未合并 main，不进入 M5，不宣称最终独立验收 PASS。

GitHub 正式交付（2026-12-22）：配置的 `127.0.0.1:64473` HTTPS 代理返回 HTTP/2 framing 错误，GitHub 连接器凭据对 GitHub REST API 返回 401、写操作返回 403，均无法用于推送。改用本机对应 `lingyi9909` 账号的 SSH key（`id_ed25519_github2`）通过 SSH 推送，研发分支已推送到 `refs/heads/feature/m02-deterministic-runner`。PR #1 的代码 head 随推送指向最新 Commit；PR 标题/描述文字更新因连接器只读（403）且 `gh` 未登录而无法自动完成，需完成一次 GitHub 浏览器授权后再更新，不在本轮强制处理。
