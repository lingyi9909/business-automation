# V0.3.6 知识驱动业务执行引擎技术设计

**设计候选 / 待独立研发审核 / 非实现交付**

基线：V0.3.5，Commit fa491f67c3c004e9725c95fd8aad1779f176fa75，Tree ef615e2136f18b02116ee91de32a2f36095408a5。分支 feature/m02-deterministic-runner。本目录只包含设计及虚构资产；不修改核心代码、运行版本、现有 Skill 或真实知识，不合并 main。通过设计审核后才进入开发。独立审核 R56—R60 已定向补充，规范性细节见 [审核整改](r56-r60-remediation.md)，本文件同步更新核心规则。

## 1. 目标与架构

把现有「每个业务一个完整 plan」升级成「系统知识一次沉淀、业务绑定差异、编译为原执行器计划」。保留已验证的 native transport、定位、组件执行、状态等待、FORM_READY 和报告体系。内网 Agent 负责发现与验证知识，程序负责加载、编译和确定性运行；外网仅开发通用策略与虚构 Ant 组件夹具。

~~~text
外网研发（仅虚构数据、真实组件库）
    通用契约 Schema + 编译器 + 执行策略 + 探索 Skill
                      | 离线程序包（不含真实知识）
====================== 内网边界 ======================
内网私有 Agent                独立本地 workspace
 系统探索 / 业务探索  ------>  候选知识 / 实际证据
 局部修正 / 验证     ------>  六类知识稳定版本（catalog）
             ^                          |
             |                       引用解析、合并、校验
         失败证据 <--- 报告 <--- 原执行器 IR / digest
                                        |
                              agent-browser 原生 CLI
                                        |
                                授权测试页面 FORM_READY
~~~

正常执行：Agent 只负责匹配业务、提参、确认摘要、一次调用 run；加载/编译/执行不调用模型，不解释 Markdown，不依赖网络知识平台。失败保留原始报告，终止执行；只有授权的另行探索才能修正知识。不是自动接管或自动重试。仍不保存、不提交、不审批；登录成功即可继续，不做身份核验；R48 HTTPS 策略和 R50 三种执行模式保持不变。

### 1.1 新旧差异及源码依据

| 模块 | V0.3.5 现状（源码核对） | V0.3.6 设计 |
|---|---|---|
| 知识存储 | business-assets/local；system/login/logout 与业务独立；安装目录内 | 外部 workspace；系统范围六类知识；兼容 v1 原始资产 |
| 公共认证 | 已有系统级共享，但 login/logout 仍用 target(s,l) 全局 role/name；旧 helper loginCore 仍有身份逻辑 | 保留 V035 登录时序，抽取公共认证执行函数、统一 resolve；不复活旧身份 helper |
| 导航/页面 | business-plan.pages/stages 内嵌；nav-fill/nav-press/navigate 已有 | 公共 route 和 page 资产，引用复用；编译展开为已有阶段 |
| 组件 | 每个字段内嵌 dynamic/picker 配置、回读和 selector | 系统级 recipe（同类多策略）；业务 scope、槽位、输入映射、联动差异 |
| 加载编译 | loadAssets 调 validateDraft，固定10个文件，原始字节 digest；compileAssets 生成 Map/stages | v2 resolver + lowering，仍用现有 compileAssets/IR；兼容 v1 digest |
| Select | fill 搜索；click/keyboard；keyboard 先找可视 title 再 aria-activedescendant/Enter | 明确 type 与 fill、异步空态、可证实遮挡键盘降级、复合显示回读、关闭策略 |
| 经验 | 原始报告/探索报告、unverified/deferred；缺少可引用版本与影响分析 | 本地修正记录、具体资产修订、原报告、候选验证、旧版保留 |
| 执行 | 单次 run、逐阶段原生 CLI、读回、scope、digest | 原执行器，新增有限策略；正常内部模型0 |

关键代码：scripts/business-runtime-assets.mjs 的 listAssets/loadAssets/compileAssets/normalizeInput；business-project.mjs 的 locations/scaffold/validateDraft；business-runtime.mjs 的 resolve、predicate、waitPage、extendedSelect、dynamicSelect、picker、checkReads、runBusiness/logoutBusiness；business-runtime-native.mjs 的 command/raw/batch；business-locator.mjs 的 locatorOk/selectorFor/scopedLocator。V035 现有 command 不接受 type，dynamic.strategy 只支持 click/keyboard；selectedCss 为每字段具体相对 CSS，代码映射仅静态 labels；Table 当前仅固定行 CSS。不能把这些当成已实现的 V036 能力。

源码审阅范围：已逐项检查当前确定性入口、资产加载/结构验证/编译、定位、执行、原生 transport、报告、登录/探索公共 helper、系统/业务模板、AGENTS、当前四个 Skill 和命令、V030—V035 增量契约/报告、真实 Ant 夹具；同时盘点全部 scripts/src/tests/fixtures 的文件及依赖关系。历史 src/dist 与旧辅助路径属于合成/兼容测试层，保留而非再次改造。现有 CLI 0.45.0 实际 help 确认 type <selector> [--clear] [--delay <ms>] [--] <text>、fill、press；事件行为与 batch type 仍需研发真实探针验证。既有实测来自 V035 报告：332默认项目、263通过/69跳过，另跑真实专项和HTTPS场景后335场景282通过/53平台跳过；不等于本版验收。

## 2. T01：知识契约及目录

机器契约为本目录 knowledge.schema.json（JSON Schema Draft 2020-12，六类 asset 的 oneOf，catalog 在 $defs/catalog）；workspace-example.json 是完整虚构例子，包含两个不同业务、公共认证、共同导航前缀、不同路径、独立页面、共享组件、经验样例。示例仅结构设计，22 个虚构资产均无真实执行验证；catalog.active/verifiedBusinesses 为空，candidateSelection 是草稿索引，禁止直接执行。workspace 标记的 Schema 见 $defs/workspace。Schema 是结构层；第3节语义校验仍必须实现。不得仅凭 JSON Schema 通过宣称就绪。

~~~text
D:/BusinessAutomation/workspace/             # 安装目录之外，用户可指定
  workspace.json                             # schemaVersion=2，工作区标记
  systems/<systemId>/
    catalog.json                             # 当前有效修订的唯一索引
    auth/<id>/r1.json                        # 一条认证流程（可含可选退出）
    navigation/<id>/r1.json                  # 一条可复用路径
    pages/<id>/r1.json                       # 一个具体页面/容器结构
    components/<id>/r1.json                  # 一种组件交互策略
    businesses/<id>/r1.json                  # 一套业务字段绑定、路径、证据
    experience/<id>/r1.json                  # 一条已观察成功或失败/未知记录
    .../r1.md                                # 可选模型说明，仅引用 JSON id/rev
    candidates/                             # 未生效修订，按同样契约保存
    manifests/<admissionDigest>.json        # 不可变候选准入清单；稳定证明引用同一清单
  legacy/business-assets/local/              # 原样复制 v1 systems/businesses
  reports/<taskId>.json                      # 原执行报告，留内网
  backups/                                   # 本地备份及迁移清单
~~~

工作区内所有真实定位、菜单、字段语义、经验、报告不可上传外网或加入 Git。程序模板和设计示例仅虚构业务。实际地址及凭证由用户当次传入；不持久化账号/密码/验证码、Cookie、真实业务输入值和原始敏感快照。真实知识的必要标签/编码规则仅保留内网；不把局部业务记录值当规则。Markdown 用于 Agent 理解语义与证据；JSON 是唯一执行事实。Markdown 不复制完整 JSON，不作为代码/命令，不参与动态执行决策。

| kind | 粒度/职责 | 内容与引用 |
|---|---|---|
| auth | 同系统同认证流程一份 | login.mode、page、controls、按模式 captchaReady、success/failure/expired、可选 logout；引用 page |
| navigation | 一条已验证有起止页面的路径 | entry/exit、search/click/navigate/row-click、来源/目标页、等待；引用 page |
| page | 一个有独立边界的页面或容器 | viewKind、scopeMode、parent、scope/readyScope、features、公共 locators、表格行规则 |
| component | 一种已验证交互策略，不是整个组件族唯一实现 | operation、slots/slotDefaults、dynamic/picker、readback；无业务标签、真实值 |
| business | 具体业务 | auth、navigation 顺序、preparePage、write/observe、stages、lookupInputs/expectedInputs、输入/联动、happyPath |
| experience | 一次实际观察 | subject 的精确修订及 contentHash、coverage、outcome/mode、诊断、环境/版本、脱敏观察、reportRef/hash、可选 candidate；非执行指令 |

所有资产 envelope：schemaVersion=2、kind、systemId、id、revision（正整数）、verification、data。R60 将配置与验证事实分开：五类执行知识的 verification 仅保存不可变声明 gaps；实际验证状态由独立不可变 experience、候选 manifest 及 catalog 稳定证明派生，不覆盖原 revision。experience 的 verification.status 只表明记录经核实。每条 route/page/recipe、business 每个 binding/显式 stage/happyPath 均须相应实际证据；logout 独立可选验证，不阻塞 login。共享 recipe 经一个字段验证不自动证明其他 binding。候选首次准入要求实际探索证据而非先有确定性成功；候选 FORM_READY 之后才允许 promote。详见 R60。

## 3. T02/T08：加载、引用、合并与执行

### 3.1 工作区、修订及迁移入口

后续实现选择优先级：显式 BA_WORKSPACE（启动参数或环境变量统一设置） > %LOCALAPPDATA%/BusinessAutomation/workspace（非 Windows 用用户目录 .business-automation/workspace） > 仅在未初始化且未指定工作区时发现旧安装目录 business-assets/local，提示一次迁移，不静默覆盖；未选择迁移前允许按原 v1 路径兼容运行。启动 cmd 保持原 OpenCode 方式，新增可选工作区路径，打印实际根目录；用户不必每次输入。不存在时创建标记与目录；已存在非空非工作区目录拒绝覆盖。路径可含中文/空格，Node24 path/realpath，沿用路径与文件大小校验，避免跨工作区引用、符号链接及 Windows 保留名。无数据库、无同步服务。

计划扩展 business-project.mjs：workspace init/status/backup/migrate，knowledge validate/promote/rollback（名称可在审核后定稿）。备份为同机目录快照+文件 SHA256 清单，不强制压缩工具；可由用户复制到内网备份位置。程序包不包含或写入 workspace。每系统一个 catalog.json（generation、active[]、verifiedBusinesses[]），引用只用 {kind,id}，限定本系统；catalog 绑定精确 revision，业务稳定证明绑定 admissionDigest 和经验 proof；精确经验引用为 {kind:"experience",id,revision,contentHash}。修订文件不可覆盖，候选只写 candidates；候选按不可变 manifest 在原执行器实测 FORM_READY，所有受影响业务均实际确定性验证后才复制原字节修订至相应目录，校验证明、再用同目录临时文件+原子 rename 替换 catalog；预期 generation 不一致停止，不能覆盖他人修改。单机同系统写入锁，仅维护操作使用，运行只读，无复杂多人权限。中断前旧 catalog 仍有效，无任何报告/证据/manifest 引用的中断临时文件可清理；已固化的候选、旧修订和报告不可覆盖或静默删除。回退通过新 generation 指向已有修订并重新验证，不改旧文件。

### 3.2 引用和合并语义

1. 读一次 catalog 与该业务实际引用闭包：business -> auth/navigation/preparePage/components -> page/parent；按候选或稳定 manifest 读取精确 contentHash 及选定探索证据验证准入，经验不执行。experience 的 subject/candidate 为非执行反向引用，不递归展开。不同 kind 同 id 可存在；kind+id+systemId+revision 唯一；不存在、跨系统、循环 parent、重复键、缺少版本、未知类型、缺少必要探索证据或 gaps 未解决直接失败（结构检查可单独显示缺口）；稳定运行另外要求对应确定性 proof。不能跨系统自动共享真实页面策略；迁移相似组件需新系统实测。
2. route 按 business.navigation 顺序连接，首 entry 等于 auth.success.page，末 exit 等于 preparePage。每段 steps 前后页连续；search 是同页已验证搜索控件、固定关键词、结果 marker，展开相邻 nav-fill/nav-press；之后 navigate 点击明确结果；普通 click/Tab/open/close 仍编译已有 click/navigate/pageRef/overlay/marker。禁止导航写业务表单、持久动作、任意代码或命令序列。
3. page.scopeMode=root：scope 是独立根（可缺省仅语义页面）；descendant：实际 DOM 子树，沿 parent 组合有效 scope；portal：parent 是逻辑归属，不作为 CSS 前缀，scope 是唯一独立实际挂载点，readyScope 是已验证绝对稳定选择器；打开须确认来源及目标，关闭核对来源消失/隐藏和目标特征。浮层归属另由 recipe 的 aria-controls/活动 owner 确认，不能选择第一个可见 Popup。页面 feature、公共 locators 用相对定位；同 URL 切换也检查容器。readyScope 不重复拼接。**R61 实施澄清：** root、descendant、portal 的 readyScope 一律为从 document 根解析的完整已验证 CSS 选择器，原样保留；仅 descendant 的 scope 相对 parent 逐层组合。feature/locator 仍相对有效 scope。缺省 readyScope 不免除实际 scope、父容器和 feature 检查。不得根据选择器字符串包含关系推断语义；已误写为相对 readyScope 的 V2 配置应局部修订。V1 契约不变。
4. 业务 mode=write 的 field.component 选择一条 recipe，类型匹配；mode=observe 不引用写 recipe，只定义观察定位、原生读法和预期来源（literal/input/mapped），作为依赖和最终回读，禁止任何写动作。slots 是显式槽位名集合。先取 slotDefaults，再用业务 slots 按键**整体替换单个 locator**，禁止递归深合并/数组拼接。多余/缺失槽位报错；组件策略、等待边界、readback 不允许业务任意覆盖，差异策略新建 recipe 修订或新 id。字段 locator.scope 相对 fieldScope，再相对实际绑定 page.scope（默认 preparePage）；rowRef 先加入唯一行范围；匿名 role/name 继承有效范围，fallback 同范围。主策略唯一且不存在才允许备用；歧义停止。组件 optionCss/popupCss 属于关联浮层，不能拼进表单 DOM scope。selected/readback locator 从同一个槽位派生旧 selectedCss；不得两份规则不一致。公共 page.locators 与业务生成 locator key 采用稳定命名（fieldId-slot），冲突拒绝。禁止重复保存同一份定位。
5. 字段 parameter、约束、值映射、依赖、wait 是业务差异。简单业务 fields 有序自动编排；复杂业务使用有限 stages（field/batch/click/add-row/wait-row/final-readback），依赖指向前序；必填依赖不可缺失。只有相邻、无联动、无页面变化、稳定兼容字段允许原生 batch（保留30字段/64指令）；动态选择/日期/联动单阶段。wait 是当前字段动作前的依赖就绪条件，必须有真实加载完成/新选项或关联状态证据；单纯 enabled 不足以证明异步联动完成，须按实际探索补充有效 marker。每次父字段写入即时回读；只读子字段按实际值精确轮询后才能完成依赖，末尾对全部实际输入字段及全部 observe 字段重新回读。lookupInputs 专供动态行路径参数、expectedInputs 专供观察预期，两者不写表单、不作为独立最终字段，但记录行键选择/观察结果；未知输入或缺预期在 open 前拒绝。新增行采用 page.formRows 的唯一新增身份差集/特征及 runtime alias，不能用 row-click 或最后一行代替。不得为迁移绕过旧 final readback 门禁。
6. 结构 Schema 之后再调用现有 locatorOk/cssOk、idOk、输入约束、marker/safeClick、动作白名单及作用域规则，补足 Schema 不表达的跨对象语义（每 locator 仅一种主策略、fallback 不含 scope/嵌套 fallback、合法 CSS 和正则、合法 key、实际读回方法/类型匹配、依赖、版本、证据和副作用）。对新类型只扩展必要有限枚举，不接受自由指令或 JS。编译错误使用明确知识 id/revision/field/slot（不带真实参数）及 KNOWLEDGE_REFERENCE_MISSING/KNOWLEDGE_CONFLICT/KNOWLEDGE_UNVERIFIED/STRATEGY_UNSUPPORTED 等。失败 CLI=0。

### 3.3 编译目标（不是第二套执行器）

~~~text
list -> load v1 OR v2
v2: resolve immutable revision set -> validate -> lower
    -> in-memory {login-plan, logout-plan, pages, stages, fields, cases}
    -> compileAssets shared semantic core -> existing IR (Map, stage.page/dest,
       actions.locator/dynamic/picker, reads, wait, deps)
    -> inspect digest -> user confirm -> runBusiness -> nativeTransport
v1: existing validator/load/compile -> same IR (不改旧文件)
~~~

v2 lowering 不在安装目录或 workspace 生成伪 v1 资产，不伪造 DRAFT/happy-path 证据；以已验证 v2 事实构建内存 canonical docs，提取 compileAssets 的公共语义编译部分，保留 v1 validateDraft 独立。确实需要新增的 IR 仅认证 mode/page/marker 与共享 locator、dynamic 输入模式/策略/读回、row-click/add-row/wait-row 的有界行定位、observe 预期与依赖等待；原阶段、错误处理、指标和最终回读不另建。示例 register-a 的 open-hub + open-a 展开为 navigate、nav-fill、nav-press、navigate、click(open Drawer)；name -> fill；category -> dynamic-select(type-enter/verified-exact-input, slots/映射)；category-name -> 只读实际值观察；status -> 观察通过后 dynamic-select(click)；展开明细 -> add-row -> wait-row -> batch 两个行字段；最后 verify 回读全部6字段。register-b 共享同一个 auth、open-hub、三个 component 修订，使用简单字段编排及另外两种只读预期来源。

digest：v1 保持现有10文件哈希，升级后仍核对运行版本及用户确认。v2 配置 contentHash 对实际字节；planDigest 对实际配置闭包、编译契约版本及规范化 IR；admissionDigest（confirmDigest）再包含本次选定探索证据的精确引用及 hash。两者不含未来确定性证明、报告、无关经验、catalog generation、Markdown、运行输入或凭证。候选 manifest 按 admissionDigest 固化；run 重新解析比对、冻结 IR。确定性成功报告与 experience 引用同一双摘要及原报告 hash，新增证明不改变摘要。promote 只原子更新 catalog 与业务稳定证明，正常 inspect 重用该 manifest；相关内容/证据/编译版本变化需重新候选验证，不能自动沿用旧 proof。查看 R60 的准入与状态机。现有 READY_FOR_USER_CONFIRMATION 与实际 FORM_READY 分离。

## 4. T03—T06：公共知识运行规则

**认证**：从当前 runBusiness 登录段提取单一 authenticate 函数，参数为编译后的 auth+统一 resolver/native transport；独立验证入口计划 node scripts/business-run.mjs inspect-auth <systemId> <authId> 与 verify-login <systemId> <authId>，前者输出独立认证 digest，stdin 传原格式 environment/address/credentials/confirmDigest/ignoreHttpsErrors，成功 AUTHENTICATED（不是 FORM_READY），可通过 logout-auth <systemId> <authId> 在相同 session/地址/认证摘要下明确退出或关闭独立 session。正常业务仍每任务新 session，复用知识不复用未知会话。认证 mode 为 password-only / fixed-captcha / request-captcha：普通登录无需验证码；固定验证码仅填入、不主动请求；主动请求沿用请求前未初始化、请求一次、正向状态变化、填验证码后复核；三种均登录一次、认证页出现且登录页消失；失败/过期优先；不读用户名水印、不 expectedIdentity。退出可选，使用同一 resolver、实际确认及登录页恢复，FORM_READY 不自动退出。原旧 business-login-core 仍有身份校验，仅保留历史测试不作为新入口。CSS/label/匿名控件、动态 namePattern 的作用域行为统一；认证跨页面 marker 在目标 page 解析，不能用旧 login.locators 的全局猜测。

**导航**：一个公共前缀可被两个业务引用，导航知识只有固定菜单关键词/目标页，不保存每次运行实际参数；动态表格 rowKeyParam 单独声明。搜索等待实际异步结果唯一，输入值核对+focus+Enter，按原 nav-press 时序；Tab 是明确 page 转换。路径尾与业务 preparePage 匹配。不重新探索已验证路径，仅补充未知 segment；共享路径变化候选验证并检查所有引用者。

**页面**：List、Drawer、Modal、Tab、Popup、Portal、Table 各自独立 scope/readyScope/features；页面等待既验证出现又验证稳定可操作；关闭动画/隐藏 DOM 使用 R44 机制；任何活动字段操作前后检查实际业务容器仍存在、会话有效，禁止回退列表。表格动态行通过 table 容器、row 集合、精确唯一行键、行内 action 表达（T07）。无新增分页框架；分页、非标准跨域/iframe 仍缺口。

**组件**：一条 recipe 对应一套可验证交互，如 select-click、select-fill-search、select-type-enter、select-click-then-keyboard、select-multiple、picker-input、picker-panel 等，不强制同类同策略。复用现有 fill/select/choose/check/uncheck/picker/dynamic-select；业务字段不存整个操作步骤，只绑定槽位及参数差异。picker panel 继续复用现有已验证 Ant 日期时间方法；非标准本地化仍待专项，不以本设计假定支持。每 recipe 要有目标、实际回读方法和成功证据，比较方法不从任意文字推导。共享验证不是全组件库兼容承诺。

## 5. T07：新增 Select/表格策略详细设计

共同前置：检查页面 scope/ready、唯一触发与输入槽位、会话、真实组件归属、输入值/映射、适用策略的目标选项或已验证精确输入协议；不可见辅助 input 只读关联，不能 type/focus。确认目标输入实际可编辑与 focus（原生 is enabled/visible、get attr、scoped snapshot 或已验证 :focus 规则），目标控件变化则重新定位；原生实际操作后验证选中值、浮层关闭、当前 Drawer/Modal 仍在、联动及最终字段回读。阶段超时沿用60秒上限，任务10分钟，不加任意 sleep 掩盖缺陷。

| 策略 | 操作语义 |
|---|---|
| click | 已验证实际可视精确选项 click；虚拟无障碍占位不当可点击项 |
| keyboard | fill/type（按 recipe）搜索或已验证导航；关联 aria-activedescendant 精确匹配目标后 focus+Enter |
| type-enter | 原生 type <target> --clear [--delay n] 文本；验证实际输入/搜索状态，按 commitEvidence 等待目标唯一及实际活动选项，或按 R58 已验证精确输入协议确认，再 Enter，验证提交后的真实选中值 |
| click-then-keyboard | 仅明确的遮挡/点击不可达且读取证明未选中、原作用域/面板/焦点可重新确认，且 recipe 已验证该降级，才走精确活动项键盘；未知失败、超时、页面关闭、歧义不得降级 |

- fill 是清空后整体填入；type 是逐字事件，可能触发键盘监听、异步查询等，不假定二者等价。type 的 native-clear 必须先实际 CLI 探针验证；verified-empty 只用于经验证的空输入，禁止把追加当替换。typeDelayMs 可选0—100，仅在实际观察需要时使用。现有 native command 新增受控 type 形状（不开放 keyboard type/raw key、任意 flags），优先原生 batch JSON stdin；必须先测 CLI 0.45/Windows 版本是否支持带 --clear/--delay 的 batch 参数；不支持则明确兼容缺口或使用已验证独立 type 调用（业务合成值，不输出凭证）。不用 JS。
- 输入文本与选中显示文本分别处理：queryMode=input/mapped 生成搜索词，matchMode=input/mapped/code-name 生成候选精确匹配。mapping 仅保存规则所需有限编码→查询词/显示标签，不复制动态全集。code-name 用固定 separator、order、inputPart 对实际完整文本分割（恰好两段、两段非空、规范化仅明确 trim）；选择目标编码时按编码精确匹配，多个同编码停止。若业务也提供期望名称（完整 mapped label）则两段同时精确核对；未提供名称时仅宣称已验证编码，记录实际名称存在但不声称预期名称一致。拒绝模糊 contains、任意正则替换。末次读回使用同一 comparator；输出只记匹配结果，不输出真实值。
- 异步搜索：暂时 emptyStateCss/暂无数据 不是立即失败；轮询已验证目标和 loadingCss/实际状态到期限，需证明当前查询已被应用（搜索值与本次输入一致、可观察的加载完成或正确精确候选，不能沿用上次查询的列表）。普通选项策略稳定唯一真实候选才进入选择；verified-exact-input 另按 R58，不把暂无数据或缺 Option 当终态拒绝。超时 OPTION_NOT_FOUND/SEARCH_NOT_READY；禁用或歧义停止，不无限滚动、不重复请求。虚拟滚动沿用有界步长、次数及局部快照；keyboard 路径允许不可点击的无障碍候选用于活动状态确认，不能要求先 click 可视选项。
- Enter 前重新解析已验证焦点目标及关联面板。commitEvidence=active-exact 要求 aria-activedescendant 唯一对应精确候选；unique-exact-active-owner 仅用于经实际探索验证的唯一精确候选且 activeOptionCss 确认该候选活动状态、同一 owner 与输入焦点仍有效，不因唯一结果就盲按 Enter；无可验证活动证据时普通键盘策略保持缺口；只有另行实际验证精确输入直接确认协议的 verified-exact-input（目标焦点、输入精确值、实际 owner、业务 scope、真实提交及联动回读）可以单次 Enter，不要求可见 Option 或 active descendant，明确无匹配/错误值/未知行为停止。需要方向键导航的策略每次移动有限 maxKeys，禁止盲按直到成功。Enter 后先检查当前业务 scope 和会话，再选中证据；R49 Drawer 消失立即 CONTROL_SCOPE_LOST/原失败码，停止并清理，不重新打开/填写列表。
- Escape 默认不使用。单选 auto 等实际关闭；verified-blur 首期仅允许已实际验证的 Tab（blurKey=Tab），其他安全焦点目标若不能表达则保留缺口；verified-escape 仅针对已真实验证不会关闭上层容器的 recipe，按键前目标焦点、面板归属、按键后上层仍存在+回读；旧 v1 多选 Escape 行为保留兼容并回归，新 v2 不自动沿用。多选复用现有集合回读和清除规则。
- 动态表格：page.rows[name] 指定 table locator、rowsCss、keyMode=attribute/cell-text、keyAttribute 或 keyCellCss、maxRows、行内 action locator。row-click 用固定 rowKey 或运行 lookupInputs 的 rowKeyParam（互斥）；在唯一 table scope 内原生 count/snapshot/get attr/get text，精确查找键，不靠首/末/序号；attribute 模式用安全字面量选择器；cell-text 模式若无法用安全稳定 locator 表达唯一匹配行，采用经实际 CLI 验证的 scoped snapshot 行结构与当前 ref，仍不能定位则 STOP。禁止用不稳定 nth 或构造 JS；行操作后检查实际目标页特征、行键证据，不做跨页猜测。表单内新增行另由 add-row/wait-row 编排与 page.formRows 规则实现，实际唯一身份/alias 后才允许行内写入和最终回读（R57）；分页、批量既有行业务修改与持久写操作不在范围。

## 6. T09/T10：探索、经验修正与回写

在原业务 Agent/Skill 下扩展两个子流程（不是新 Agent 服务）。/business-explore 可先运行 knowledge list/inspect 或系统索引，按以下步骤：
- 系统探索：匹配 systemId；先复用有效 auth，独立验证必要认证；记录公共主页、菜单搜索、共享路径、容器及实际组件策略。已有稳定知识且适用证据无变化时不重复探索，只实际执行必要路径/页面确认。
- 专项探索：选择业务与 preparePage，引用已验证公共 route/recipe，补充未知分支、字段 scope/slots、值规则、联动；只用合成数据实际操作至表单准备并逐字段即时/最终回读。新组件差异先尝试已有适用策略，未知才局部探索。输出 schema 合规候选 JSON + 可选简洁 Markdown，记录 evidence 对应精确修订和字段，不只写总结。
- 保存重读 -> 结构/语义/编译校验 -> 真实 Agent 探索证据关联到精确配置 -> 无必要 gaps 才允许候选 inspect -> 固化 manifest 并用户确认 -> 原执行器候选单次 FORM_READY -> 影响业务逐一实测 -> promote -> 正常 inspect/确认。首次不要求已有确定性成功；候选报告 candidate=true，不能冒充稳定成功。状态由不可变配置、独立 experience 及 catalog proof 派生（R60）；任何证据缺失不允许通过。

修正闭环：run STOPPED 原始 JSON 写本地报告（taskId、digest、revision 来源、阶段、失败代码、已完成、回读、cleanup、指标）。Agent 根据失败 stage/slot 找到原 asset/revision 与历史同策略成功证据；先判断环境/会话/证书/临时加载问题还是实际知识变化，不自动改公共知识。仅授权的独立探索复现失败环节，可能需执行公共认证/导航达到该页面，但不重新探索这些已知步骤。记录 failure experience、候选修订与具体变化；以真实页面同场景验证候选，再完整业务回读及受影响引用者验证（公共 recipe 变更涉及两业务均要实测，不能只编译）。通过才切 catalog；失败保留原稳定版本，候选本次尝试 FAILED/UNKNOWN，报告不覆盖。下一任务直接读取新 revision，无需 Agent 逐步探索；不在旧执行期间自动改写或接管。R50 HYBRID 独立汇总，成功经验不将 Agent 成功伪装为确定性成功。回退需重新确认回退后的实际 digest（原内容与证据相同时可为原摘要）。非必要缺口 deferred 明确说明，不强行补齐外围能力。

## 7. T11：V0.3.5 兼容与局部迁移

当前 v1 固定 sys: system.json、LOGIN.md、login-plan.json、logout-plan.json；biz: manifest.json、business-plan.json、input-schema.json、SKILL.md、test-cases.json、exploration-report.md；系统目录按 systemId，旧业务目录全局 businessId。实际 loader 调用 validateDraft 要求 DRAFT/schemaVersion1，读取全部10文件并生成 digest，旧模板身份步骤名保留格式兼容而非实际执行。迁移不改这些文件、原报告或确认信息。

1. 程序首次发现旧资产：migrate --dry-run 打印文件数量、系统/业务匹配、冲突、现有缺口；不读出真实内容。明确迁移后原样 copy 整个合法资产目录（包括固定10文件之外所有补充 Markdown 经验及其他合法普通文件）到 workspace/legacy/business-assets/local（SHA256 逐文件一致，备份清单）；源目录保留，失败可清理临时目标，绝不删除。新版 loader 对旧布局传明确 legacy root，模板从安装目录读取；不因 validateDraft 创建路径污染旧文件。旧 v1 digest/编译计划一致，现有业务可直接执行，不需要重新探索。额外 Markdown 保留原路径和字节，只供内网理解，不参与旧摘要；不可复制文件明确阻塞迁移，保留源文件，不自动删除。
2. list 统一显示 systemId/businessId/schemaVersion/source/status；同一业务可并存 v1/v2 候选，稳定 v2 catalog 明确生效后才选 v2，否则选 v1；冲突要求明确选择，不静默合并。v2 生效后若引用缺失/失败，停止而非暗中回退。回退是明确本地动作。
3. 可选局部转换：按 v1 login/logout 拆 page/auth；原 pages 转 page；前置导航 stages 提取 route；字段 action+reads 转 recipe+binding；input-schema 保留字段约束，test-cases/unverified/deferred 作为历史证据。仅提取已有实际相同策略、同系统且一致证据；复杂/未表达阶段保留 v1 整体运行，不强制拆分，不按 CSS 相似度盲合并。历史 VERIFIED/happy-path 可引用原始观察证据，但只证明原行为和原字段，不自动证明新通用 recipe、Type-Enter 或拆分语义；新修订候选需实际验证，优先局部并最终回读，不能伪造通过。
4. 迁移验收：旧原始10文件 hash、旧 inspect digest、原 IR 阶段/读回、旧两组真实业务结果一致；升级安装目录替换甚至删除旧安装不影响 workspace；备份/恢复验证；运行时不覆盖任何资产。Windows Node24 中文空格路径、重复迁移、冲突、损坏 catalog/中断写入专项。

## 8. 实现边界、任务拆分及验收

优先序：M1=T01/T02/T08基础/T11兼容；M2=T03/T04/T05/T06及编译；M3=T07原生策略；M4=T09/T10；M5=T12全链路。每批先开发独立回归再联调；不因做知识目录而推迟实际 Type-Enter 能力验证（M1 同期先做原生探针，正式实现 M3）。具体任务及验收见 tasks-and-acceptance.md。代码复用/修改范围见同文。设计不引入 RAG、向量数据库、新模型、审批平台、复杂权限、Code-Harness 修改、生产操作、TreeSelect/Cascader/Upload 等新增组件。

设计期仅确认 Schema、虚构示例的结构/引用及 R56—R60 离线设计探针、源码与 CLI help；不声称已实现或真实页面验收。研发须在 Mac 原生 CLI 与真实 Ant 测试后，使用 Windows Node24 实机离线复测；实际内网私有模型生成真实知识及具体业务仍由内网团队验收，不提供真实资产给外网。交付以具体代码树、实际记录和独立审核为准。
