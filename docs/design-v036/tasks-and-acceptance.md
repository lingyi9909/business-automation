# V0.3.6 研发任务与验收矩阵（设计阶段）

基线及总体约束见 README.md，R56—R60 规范性细节见 r56-r60-remediation.md。以下均为研发后须取得的证据，不是已经执行的测试。

## 1. T01—T12 任务拆分

| 任务 | 研发内容、主要产物 | 依赖 | 验收标准 |
|---|---|---|---|
| T01 P0 统一知识契约 | 六类 v2 asset schema、catalog、语义校验、模板及虚构例；状态/证据/引用规范 | 无 | 6类合法/非法结构；未知字段、缺槽、错误类型、跨系统、配置内伪造 VERIFIED、只读字段携带写策略、阶段非法类型、认证错误组合、经验反向引用非执行；拒绝真实凭证、自由脚本及动态 ref；失败 CLI=0 |
| T02 P0 workspace 持久化 | 统一路径解析、init/status/backup、独立存储、不可变候选修订/manifest/cat 原子切换、启动脚本及说明 | T01 | 中文/空格路径、默认/显式路径、重启/升级、备份恢复哈希一致（含历史补充 Markdown）、原安装删除不影响；中断/并发 generation 冲突保留旧 catalog；不把真实资产打进程序包 |
| T03 P0 公共认证 | 提取当前 authenticate/logout 流程、共享 resolver、独立 inspect-auth/verify-login/logout-auth、原有 HTTPS 策略 | T01,T08 | 两业务同一 auth；同系统同知识修订，三种认证模式分别独立登录/退出，缺凭证 open 前拒绝；CSS/label/role 及动态验证码正向变化；登录/失效/证书负例；无 expectedIdentity、身份调用0；不保存凭证；登录验证不是 FORM_READY |
| T04 P0 公共导航 | route 引用、公共路径前缀、搜索/异步结果/Tab/目标页转换 lowering | T01,T05,T08 | A/B 共用 open-hub；各分支只补未知路径；搜索值及结果精确、目标等待；同名/重复结果/错误页停止；无业务写之前的意外动作 |
| T05 P0 页面结构 | root/descendant/portal、List/Drawer/Modal/Tab/Popup/Table、scope/readyScope、页面切换统一 | T01,T08 | 同 URL Drawer 列表同名字段、新增表单行唯一身份及别名、嵌套 Modal、隐藏 DOM、多浮层/错误 Portal、Tab 切换；普通 Modal/Drawer/嵌套各10轮无失败；窗口消失不误操作；原 R44—R46 负例保留 |
| T06 P0 公共组件 | 按 recipe 分类；slotDefaults 与字段 bindings、组件类型/读回方法检查；复用 v035 fill/select/choose/picker/动态多选等 | T01,T05,T08 | 两业务共享同 recipe id/rev；只提供 scope/slot 差异、值规则；替换 slot 不影响其他字段；非法覆盖/缺槽/不兼容字段类型拒绝；共享策略不同绑定分别验证；observe 不引用写组件，联动只读按实际值验证；旧16字段链路回归 |
| T07 P0 原生策略 | 实际 type/fill 事件探针及 transport 白名单；Type-Enter（active-exact 与 verified-exact-input）、精确活动项、虚拟遮挡键盘降级、异步空态、复合读回、联动、匿名控件、Escape 关闭策略、动态行键 | T05,T06,T08 | 见下文 C01—C12 及 R56—R60 增量专项矩阵；不能靠模拟 CLI 或仅手写 HTML 通过；安全失败时未影响非目标字段；CLI/耗时实际测量；无新增模型调用 |
| T08 P0 resolver/编译 | v2 读取、依赖闭包、合并、lowering、公共语义编译、来源定位、planDigest/admissionDigest、有限 stages 与观察预期；保留 v1 接口 | T01,T02；与 T03—T07 并行细化 | A/B 引用实际同修订，生成明确阶段及所有回读；缺引用/循环/冲突/未知策略/未验证/摘要过期、新增行 alias 未定义/使用顺序错误、观察字段写动作、缺最终回读全部在 open 前失败；无关资产变更不影响摘要；相关依赖变更使旧摘要失效；执行中无模型/MD 解释/热更新 |
| T09 P0 探索 Skill | 系统探索、专项探索两个子流程；schema 候选生成、真实探索证据精确绑定修订、落盘重读、候选 inspect/确认和复用清单 | T01,T02,T03—T08 | 虚构 A 初次探索产出可执行资产，B 复用认证/公共 route/recipe 只探索差异；Skill 通过实际 CLI 操作及证据生成验证；真实内网私有模型效果内网验收，不以外网模型声称通过 |
| T10 P0 经验修正 | report source、精确 revision、失败/成功经验、候选比较/验证、不可变 manifest、确定性 proof、promote/rollback | T02,T08,T09 | 故意使 B 某个 field 的旧 locator/策略失效，原报告保留；局部修正，验证候选和所有受影响业务，再生效；下次原确定性执行直接成功，旧版/失败证据仍存在；失败候选不能生效；首次有探索证据即可候选运行，不能仅因探索成功就稳定；新增确定性 proof 不改变原双摘要，未修改运行中计划；不冒充 HYBRID 成功 |
| T11 P0 历史兼容 | v1 原样迁移及 adapter、可选局部转换、冲突/备份、保留旧 digest/IR | T01,T02,T08 | 旧 v030/v032/v033 资产验证、复制前后哈希、v035 digest/阶段/回读等价；完整目录及额外 Markdown 原字节保存；重复迁移幂等、冲突拒绝；旧能力无需重新探索，无法转换仍以 v1 运行；v2 生效失败不静默回退 |
| T12 P0 全量验收 | 真实 Ant 双业务应用、实际 native CLI 测试、Windows Node24 离线复验、报告与 PR | T01—T11 | 两业务分别连续3次 FORM_READY、全部实际输入及只读观察最终回读、列表区原值不变、内部模型0；经验更新后再次执行、升级后执行；历史全量及实际原生专项；每项证据、指标、未覆盖能力、Commit/Tree 一致 |

T08 是现有编译器增强，不是独立第二引擎。M1 先交付契约/持久化/v1 路径/基础解析，T08 的新策略语义伴随 M2/M3 逐项完成。T07 先做 CLI 实际探针，解决当前真实内网策略表达的阻塞；不等待复杂外围建设。

## 2. T12 真实 Ant Design 测试应用

沿用 fixtures/v033 的真实 Ant Design 5.27.6、React 18.3.1、独立测试依赖、HTTPS 夹具；新增 fixtures/v036（规划），不替换历史夹具。不修改真实业务页面、不用手写伪 Ant 代替真实控件、不使用浏览器 JS 注入。测试前端自身正常 React 组件/事件逻辑允许构造合成故障，执行器仍仅原生 CLI。

同一个虚构系统：
- 登录页（三种认证模式分别构造，A/B 共享主动获取验证码流程，成功/失败、退出），主页→业务中心（异步搜索或菜单、Tab）。
- 业务 A「虚构登记A」：列表查询、动态行详情 Modal、新增 Drawer，名称、复合编码类别 Type-Enter、自动生成只读类别名称、联动状态、动态新增明细行及行内填写、文本/数字、日期。
- 业务 B「虚构登记B」：不同业务列表、独立 Drawer/Tab，标题、复合编码类别共享 Type-Enter recipe、不同值映射和状态字段、虚拟可视/键盘降级、复选/多选/日期范围。
- 同一认证、公共 open-hub 导航、公共组件 recipe；分别保留独立字段/页面 scope、业务路径尾段和参数。示例 JSON 的 A 含6字段及阶段，B 含5字段及简单编排，用于说明引用，不等同最终验收夹具；正式夹具覆盖本节完整场景。
- 搜索异步返回（先清空，再显示暂无数据、loading、结果），真实 Ant Select 支持 onInputKeyDown 键盘事件的可观测合成模式，区分 fill 与 type；构造遮挡层、隐藏无障碍选项、Drawer Enter 关闭、同名外部控件、联动延迟、双浮层、禁用控件。测试应用可记录合成事件序列作为旁证，执行器不读内部应用状态/网络接口，只读原生页面。用独立 CLI 回读证明选择值和列表值；测试内存状态断言不能替代实际 UI 回读。

### 2.1 C01—C12 策略专项（真实组件）

| ID | 场景 | 必须满足 |
|---|---|---|
| C01 | fill 与 type 对真实 Ant search 输入 | 同输入，两种策略产生实际不同事件/查询表现的证据；type --clear 正确替换非空文本；实际 CLI/批次语法验证，禁止 JS |
| C02 | Type-Enter（活动选项策略） | 真实输入→暂空→精确候选→活动项→Enter→真实选中值；不同数据两次以上；复合编码及名称精确回读；无点击假冒 |
| C03 | 活动选项策略无活动项、重复目标、错误焦点、外来面板 | 不允许 Enter 或误写；对应错误码；目标及非目标字段保持 |
| C04 | 虚拟 240+ 项实际遮挡 | 原生 click 失败分类及选中值核对；验证过的降级能精确键盘成功；未知 CLI_FAILED/已选中/歧义/面板丢失不可再次点击或降级 |
| C05 | 异步暂无数据与旧结果 | 短暂无数据最终成功；长期空/过期结果超时停止，不选旧候选，不重复无界请求 |
| C06 | 编码—名称复合显示 | 正确映射/分隔比较；同名前缀、同编码歧义、错误名称、异常分隔停止；仅编码输入不夸大名称验证 |
| C07 | 联动 | 父真实回读后等待新子选项/状态，延迟及重新渲染；旧候选/缺依赖失败；最终重新读取父子 |
| C08 | 多匿名 combobox、字段级备用、同名列表 | 唯一 scoped 定位及 fallback；不持久化 @eN；列表5项原值保持；禁止全局回退 |
| C09 | Escape 风险 | 默认不发送 Escape；实际验证的 blur/escape 策略分别复测；Escape 或 Enter 关闭 Drawer 时 STOPPED，不继续填列表 |
| C10 | 动态表格行 | data-row-key 与唯一 cell-text 路径分别真实验证；行重排、重复键、缺键、同名行内按钮；精确唯一行点击详情，确认目标 Modal，不使用 nth；分页未覆盖明确缺口 |
| C11 | 历史组件与弹窗 | 日期时间/范围/多选/文本清空/整数/动态Select、禁用日期时间/双浮层/遮挡、30轮开关，V035 HTTPS/HTTP/严格证书模式保留 |
| C12 | 原生失败/状态恢复 | 超时、会话失效、页面/作用域丢失、值不一致停止并保留原报告；不保存/提交/审批，不自发 Agent 接管 |

### 2.2 端到端验收顺序

1. 默认全量及结构专项；v1 迁移前后读取同一业务（原10文件摘要、IR、原生执行、结果一致）。所有必要测试不得用 skip 冒充通过；历史平台跳过单列原因。
2. A/B v2 首次真实业务分别3次（共6次、不同合成数据、同一 CLI 版本），实际 DETERMINISTIC + FORM_READY，登录 VERIFIED、所有必需及已提供写字段和全部只读观察即时/最终回读，列表区5/5值不变，Agent CLI=0、内部模型0、无保存提交审批。比较旧有兼容链路指标；不把 Agent 探索耗时当确定性耗时。
3. 公共复用证明：两个业务的 inspect 解析清单显示相同 auth/open-hub/component 修订；业务 JSON 未复制公共流程；B 探索只新增未知路径/差异，不重新发现认证或已有 recipe；证据记录 reused/discovered 数量（按实际记录，不能猜模型次数）。
4. T10 局部修正：改变 B 真实组件配置以使旧策略失败，记录原 STOPPED；候选修改只限相关 binding 或 recipe；验证业务及受影响者，升 revision；下次直接读取新知识并 FORM_READY；失败候选不切换、rollback 后可用原修订。保留旧原始报告与知识。
5. T02/T11 升级：冻结 workspace 原始哈希，替换安装目录（独立临时目录模拟旧安装删除），验证 workspace 未被覆盖、旧/v2 资产可用、必要新摘要确认后同数据再运行；恢复备份并验证一致性。
6. Windows Node24 真实离线环境：实际 CLI 版本/help、启动及路径、schema/compile、三种认证、只读观察、新增行、两种 Type-Enter、原生 batch type 与浏览器业务、HTTPS、自签证书、登录/退出、上述关键异常；若内网 CLI 不支持 type 明确能力缺口，不能模拟为通过。外网开发机 Mac/Node26 的成功不能替代 Windows。
7. 交付测试命令、实际浏览器日志（脱敏）、知识引用清单、六次报告、修正前后报告、迁移/升级哈希、性能对比、版本/Commit/Tree/PR。独立研发审核后才在真实内网验证知识生成和业务闭环。

性能基线使用 V035 同应用同数据同 CLI：记录编译 ms、实际执行 ms、CLI/原生指令、完整/局部快照、batch、每组件耗时、回读、模型内部/外部。对相同旧业务新旧计划分别实测，正常路径不因知识分层增加浏览器探测；若变慢须定位原因并说明新增核对价值，不能以取消实际回读换性能。不设脱离实际的固定耗时目标。Type-Enter/降级和联动使用实际场景测量；性能结果不是本次设计已完成项。

### 2.3 R56—R60 增量专项（必须并入 T12，不替代 C01—C12）

| ID | 正例 | 负例及必须停止条件 | 实际验收证据 |
|---|---|---|---|
| C13/R56 | 真实 Ant Select 编码选中后自动异步填入只读 Input 名称；literal/input/mapped 各一例 | 子字段 visible/enabled 但旧值/空值/错误名称；映射缺项、输入缺失、observe 带写策略、最终子值漂移 | 原生 get value/text 实际匹配，等待真实值；只读字段零写指令；父子均最终回读；依赖未通过不继续写 |
| C14/R57 | 真实 Ant Table/Form.List 预置两行，展开明细、点击一次新增、等待唯一新增键、批量填新行，最终独立回读；属性差集/单元格差集/唯一特征各一例 | 零行/多行/重复键、旧行身份变化、重排后身份不明、隐藏虚拟不全、alias 未绑定、作用域消失、未知点击结果、缺最终行字段；禁止 nth/最后行 | 新旧集合或实际特征证据、唯一 alias、原生点击一次、旧行及列表原值未改、行内字段最终回读 |
| C15/R58 | 真实 Ant Select：短暂无数据后出现结果（旧 active-exact）；无可见 Option/无 aria-activedescendant 但精确输入 Enter 实际成功（verified-exact-input）；分别验证 marker 与 commit-probe | 真正无匹配前置拒绝、Enter 后拒绝、错误值/模糊前缀、搜索文本未提交、旧选中值、错误焦点/owner、Drawer 关闭及联动错误 | type 真实事件、原生读取精确输入、同一 owner、Enter 至多一次（前置拒绝0次）、独立 selected 与只读联动回读；无盲按/默认选项 |
| C16/R59 | password-only、fixed-captcha、request-captcha 三种真实独立登录退出，HTTP/HTTPS 策略继承 | 模式混用、缺必要凭证、登录失败/超时/过期、证书失败 | 密码模式无需验证码，固定模式无请求点击，主动模式请求一次并验证正向变化；认证 AUTHENTICATED 不冒充 FORM_READY，身份检查0 |
| C17/R60 | 候选结构通过但无证据不能运行；添加实测探索证据后第一次可确认运行；候选实际 FORM_READY 后独立 proof，promote 后稳定直接运行 | 仅结构/Agent 成功直接 promote、失败/HYBRID/伪造证据、错 hash/错业务/缺 binding 或 stage/happy-path、共享 recipe 一次成功冒充另一绑定、相关内容或编译版本变化 | 候选与稳定前后相同 planDigest/admissionDigest 和资产字节；原 reportHash；独立 proof；无关经验追加不改变摘要；共享变更须全部受影响业务实际通过；失败稳定 catalog 原字节不变 |
| C18/T11 | v1 固定10文件之外新增多份中文 Markdown 经验及嵌套笔记，迁移、升级、恢复 | 冲突、非法路径、链接、无法复制、损坏源 | 完整逐文件 SHA256 与原路径、旧执行 digest 不变；无静默丢失、不解释 MD 执行 |

R56/R57 需要新增语义编译检查：所有 observe 字段必须有精确预期、无写动作、预期参数已声明且依赖已完成；显式阶段前序依赖、page 转换、alias 唯一、add/wait 相邻、最终覆盖完整。R58 只允许经真实正负例验证的 exact-input recipe 首次准入；R60 的结构和状态机探针不得冒充浏览器或私有模型验收。正式候选验证用完整测试输入覆盖全部绑定（包括可选策略的实际适用样例），证据覆盖不足不得 promote。

## 3. 代码复用及必要修改清单（审核后实施）

| 文件/模块 | 复用范围 | 计划改动 |
|---|---|---|
| scripts/business-runtime-assets.mjs | normalizeInput、marker/safeClick、编译字段/页面/阶段、最终回读、v1摘要 | load/list 分发 v1/v2；提取共享语义编译，支持已解析 auth、slot/route lowering 结果、lookupInputs、T07有限字段 |
| 新增 scripts/business-knowledge.mjs（建议单一模块，必要时拆 schema/resolve） | 复用 readDoc、id/path、locator 校验思路 | workspace/cat读取、引用解析、证据校验、lowering、来源信息、digest；不得实现浏览器运行 |
| scripts/business-project.mjs | scaffold/validateDraft、模板、版本/status | workspace 及候选/备份/迁移/知识管理入口；v1 校验不破坏；结构验证与语义编译共享规则 |
| scripts/business-runtime.mjs | runBusiness/logoutBusiness、capture/resolve、picker、scope/overlay、batch、checkReads、错误报告 | 抽取公共 resolver/context 和 authenticate；增加 auth marker scope；复用 extendedSelect 增量策略、type/焦点/活动项、联动实际观察、动态已有行及新增行、复合比较；统一诊断；不建新 runner |
| scripts/business-runtime-native.mjs | spawnSync shell:false、隔离配置/会话、HTTPS、JSON batch、指标 | 增受控 type 与必要结构化遮挡诊断、受控 focus 证明；先以真实 CLI help/实际探针验证参数；不允许任意 argv/eval/CDP |
| scripts/business-locator.mjs | cssOk/locatorOk/selectorFor/scopedLocator | 统一认证使用、页面/字段/slot继承、表格精确行策略；保持历史 scope/fallback |
| scripts/business-run.mjs | list/inspect/run/logout、stdin JSON | workspace 路由、知识来源与缺口、候选 manifest/确认、独立 inspect-auth/verify-login/logout-auth、lookupInputs/expectedInputs；兼容原参数 |
| scripts/business-report.mjs / business-compare.mjs | R50 模式、统计、UNKNOWN | 原报告独立留存、revision 来源、局部修正证据；不引入统计平台 |
| .opencode/skills/*、commands、agent、AGENTS.md | 当前业务探索/执行/登录/退出约束 | 系统与专项探索规范、workspace、修正/promote、T07知识契约；保持既有入口，不在项目目录写真实资产 |
| business-assets/templates、run-windows-opencode.cmd | v1 模板、Windows 启动 | 新 v2 虚构模板、外部路径初始化、备份/迁移提示；安装包不含真实知识 |
| fixtures/v033、tests 及新 fixtures/v036 | 真实 Ant 夹具、历史模拟/原生测试 | 新双业务真实 Ant 测试及 C01—C12、schema/引用/持久化/迁移/经验测试；保留旧夹具 |
| src/dist、旧 business-explore/login/observe helper、旧执行门禁 | 历史合成/可选工具及测试 | 原则不改；若仅兼容路径参数必要适配需专项说明，绝不启用旧身份校验或正式提交 |
| package.json/lock、运行版本 | 当前 Node >=22.16、内网 Node24 | 正式开发时才升 V0.3.6；不引入新运行依赖，JSON Schema 作为契约，运行校验优先现有纯 Node 语义函数；任何额外验证器仅测试工具 |

本阶段没有上述实现改动。设计审核重点：知识是否真正可编译、是否避免重复事实、v1 是否无需完整重探索、Type-Enter/动态行是否有限且可证实、workspace 与真实知识内外网隔离、验收是否能证明确定性而非 Agent 成功。
