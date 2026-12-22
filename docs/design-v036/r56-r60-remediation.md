# V0.3.6 独立设计审核整改 R56—R60（规范性补充）

审核基线 b7c5973ee1586e108b5f26059cb36c5e547d9231。原总体架构、六类知识、独立 Workspace、原执行器、M1—M5、内外网隔离及 FORM_READY 边界保持不变。本文件与更新后的 README、Schema、示例、任务矩阵共同构成当前设计契约；不代表运行能力已经实现。

## R56：只读联动字段及实际值验证

binding 使用互斥的 mode=write / observe。write 保留 component、slots、required、约束、值映射、依赖、即时/最终读回。observe 只包含 id/type/page（可选，默认 preparePage）/rowRef（可选）/fieldScope/dependsOn/observation/verification；禁止 component、slots、required、写策略、fill/select/check 等动作。业务不为 observe 字段创建写入参数；它也不是可选跳过的字段。

observation = locator + method(value/text/checked/titles/range) + expected + timeoutMs，可选 settled={locator,expected} 用于实际联动加载完成条件（该条件满足后仍须精确读值）。range 必须声明 endLocator；实际读法按类型语义校验，沿用现有严格数值、日期、集合比较，不以文本包含、可见、enabled、非空替代值一致。三种预期来源：

| source | 数据来源 | 规则 |
|---|---|---|
| literal | 知识中的稳定预期常量 expected | 只存规则常量，不存本次业务数据 |
| input | parameter | 引用已声明 write 输入、lookupInputs 或 expectedInputs；不允许引用未知/observe id |
| mapped | parameter + mapping[{input,expected}] | 有限且实际验证的映射；精确键唯一，禁止猜值 |

expectedInputs 是独立只读预期输入（仍使用 stdin businessData），不生成浏览器写入阶段；与 write、lookupInputs ID 互斥。必要预期缺失、类型不兼容、映射缺项/重复，编译或输入检查直接 STOPPED，CLI=0。观察字段的输入来源若为 write，必须是其已完成依赖（直接或传递），不能读取未来输入来冒充实际父字段已操作。预期在浏览器启动前计算并冻结。父字段操作后首先实际回读父值，按已验证联动的加载/状态条件等待，再轮询原生 get value/text/is checked 等，直至子值与预期精确一致。必须核验当前容器、行身份及会话；若已有相同正确值且无待处理联动，允许实际回读确认，不强制制造变化。若父改变且页面仍有未完成联动，必须等待实际加载完成/观察到的更新证据，不能读取旧值就成功。超时 OBSERVATION_VALUE_MISMATCH/DEPENDENCY_NOT_READY，缺失/歧义/作用域消失按原诊断停止。只读子值不参与写 batch；运行时用原 stages 的纯等待/reads 阶段，增量扩展 reads.expectedSource，最终再读所有已提供 write 字段及全部 observe 字段；不把 observe 强行塞进旧 written 参数校验。

完整虚构示例 register-a：category 输入 A01，Select 实际选中 A01 - 虚构甲，自动填入只读 category-name=虚构甲（mapped），再写 status；父子及状态最终分别回读。register-b 同时演示 input 与 literal 预期。Schema 中 observation 不允许 visible/enabled 作为 method。已有 write.wait 仅为操作前置，不能替代观察值；有必要联动读回必须新增 observe 并作为后续字段依赖。

## R57：有限业务阶段与动态新增行

businessData.stages 可省略（简单业务沿用 fields 顺序自动生成阶段和最终回读），复杂业务显式声明有序 stages。每阶段 id/page/dependsOn/timeoutMs，依赖只指前序且执行顺序固定；不是通用脚本/DAG 调度器。字段 page 默认为 preparePage；click 可声明 to（目标 page），wait marker 在目标页；最后必须回到能实际读回全部字段的准备表单。若多 Tab 隐藏字段无法在当前页面安全回读，暂保留能力缺口，不伪造最终验证。

| kind | IR lowering 与约束 |
|---|---|
| field | 绑定一个 write 或 observe；write 单阶段，observe 纯等待/读 |
| batch | 仅稳定 write、1—30 字段，同一页面/可核验范围，无内部联动/动态操作；保留原 batch 限制 |
| click | 当前页已验证 target，effect=form-local、wait 必需，可切换页面；不接受保存/提交/审批等 |
| add-row | 当前页已验证非持久化新增行按钮；rowSet 与唯一 alias；先采集实际行身份基线，再单击一次 |
| wait-row | 紧接对应 addStage，依赖该阶段；实际检测唯一新增行并绑定 alias；本阶段不写 |
| final-readback | 唯一且最后一阶段，精确覆盖所有声明字段；按原逻辑跳过未提供的可选 write，observe 不跳过 |

每字段恰好一个正常 field/batch 阶段，依赖必须先完成；不允许未知重复字段、重复别名、等待前使用别名、add-row 后不等待就写、缺/重复最终回读。显式阶段需验证所有非持久化交互的实际探索证据（coverage part=stage）；click 禁止以 effect 字符串自行声明未验证按钮安全。原 compileAssets/stages 复用；只新增 add-row/wait-row 受控动作、执行上下文 rowBindings、observe read 预期；不增加通用执行框架。

page.formRows 与原 page.rows 分开：后者用于已有行的 row-click；前者描述表单内部新增行（table 公共 locator、rowsCss、maxRows、identity）。新增前在实际可见唯一表格范围内采集可比较行集合；上限、重复身份、无法读取全量、虚拟行集合不完整即停止。三种身份模式：
- attribute-difference：原生属性读取，例如 data-row-key；前后键集合只新增一个、旧键全部保留。
- cell-text-difference：已验证稳定单元格标识，精确文本前后差集；不能以行顺序代替。
- unique-feature：已验证行内稳定特征 featureCss，新增前零匹配、新增后恰一匹配且总行数增加1；已有行集合不被替换的实际可观测证据须在探索验证（如果无可证明身份则不支持）。不得依赖“最后一行”“第N行”或动态 @eN。

wait-row 对真实状态有界轮询，确认该表单/表格仍唯一且旧行未改变身份、只有一个新增行、行已可操作；保存 alias -> 实际稳定身份描述（仅内存），不保存浏览器临时引用。后续每个 rowRef 字段定位从页面 scope→表格→实际唯一行→fieldScope→slot，实际重定位并验证行身份与字段可操作；最终同样重定位读取。身份变化/重排后无法确认、重复/多行出现、行消失、超时、Drawer 关闭立即停止。未知点击结果不再次 add；失败不自动删除、重开或再次新增。所有新增仅测试表单内存状态，不持久保存。

register-a 完整例：name/category/category-name/status -> click 展开明细并等待表格 -> add-detail -> wait-detail -> batch line-name/line-note（共享 text-fill，rowRef=new-detail）-> verify 6字段。以示例 inputs 实际请求时不传 category-name，读回却必须覆盖它。另一个业务可继续简单 fields shorthand。正式 fixture 必须用真实 Ant Table/Form.List 等真实组件验证属性/单元格/特征识别、重排、已有同名行、重复键、零/多新增、点击未知、最终回读及列表值不变。

## R58：verified-exact-input 策略

保留 active-exact / unique-exact-active-owner 及 click、keyboard、click-then-keyboard 现有设计。新增仅限 type-enter + inputMode=type + 单选 + ownerRule=verified-input-owner 的 commitEvidence=verified-exact-input；需要 exactInput、searchSlot、ownerCss、已有组件归属规则。该分支不要求 optionRole/optionMatch/optionCss/activeOptionCss 或 aria-activedescendant；不得退化成通用自由 Enter。popupCss 表达已知可能浮层的范围，用于排除外来可见面板，**不要求该浮层或选项实际可见**；ownerCss 是字段范围内实际已验证的活动 owner。associationSlot 和 searchSlot 必须解析到同一实际输入或已验证同属一个唯一组件的节点。任何外来浮层、多个 owner、错误焦点、作用域丢失停止。若无可证实的输入归属/提交结果，保留缺口。

前置：真实探索已验证该组件确实以精确输入值（业务 input 或已验证映射 query）触发 Enter 提交，且不会进行持久化写；同一策略必须有有效值成功、真正无匹配及错误值的实际证据，绑定也要有独立真实读回证据。只接受精确编码/完整名称等明确关键词；输入原生 type --clear 或已验证空值方式，核对实际 input value 与目标 query 完全一致、作用域、焦点和 owner，等待已知加载完成，不使用模糊前缀。选中结果的回读 locator 必须与搜索输入不同，并有实际已提交的选择值/标签证据，不能把仍显示的搜索词当选中值。

exactInput.readyMode:
- marker：readySlot 是实际验证的可确认输入就绪标记（不是任意 visible/enabled）；按原生 marker 状态读取，加载中则等待，明确 rejectSlot 时停止；只在可确认状态出现后 Enter。
- commit-probe：用于组件只能在 Enter 后解析精确输入、无可见 Option/活动项且没有可靠的前置命中标记。须实际验证一次 Enter 是该组件无持久副作用的确定性确认动作，非法输入不会自动选默认/首项或写其他字段。已知 loadingSlot 活动时等待，明确 rejectSlot 表示终态无匹配则停止；无任何终态信号不凭空判断“有匹配”，仅在已验证协议下核对精确值、唯一焦点/owner、作用域、无已知加载和拒绝后允许**一次** Enter 作为确认，随后必须证明真实提交成功。否则拒绝/不一致/超时 STOPPED；不再次 Enter、不 ArrowDown 猜测、不转 click/其他策略。

Enter 后立即确认 Drawer/Modal 与会话仍在；真实 selected 值按 exact/label/code-name 比较，并验证提交后关闭或实际验证的 closeMode、R56 只读联动。未选中、原值仍在而不符合预期、真正无匹配、输入文本未转换、联动错误、未知页面行为均停止；不得把原始 query/暂无数据/CLI 成功当业务成功。短暂无数据不等于终态无匹配，empty/loading 的语义由已观察证据确定；没有可靠 marker 时 commit-probe 不是普遍放宽，而是独立经过正负例验证的具体 recipe。

真实 Ant 专项：使用真实 Ant Select + 正常组件 onInputKeyDown/异步数据事件实现虚构 exact resolver，测试页面业务逻辑可以响应 Enter，执行器不读内部状态、不注入 JS。A/B 共享 select-exact-input recipe；现有 select-type-enter（active-exact）仍单独回归。测试：短暂无数据→正常结果；无可见 Option/无 aria-activedescendant 但精确输入实际提交、独立 selected 显示和自动名称值正确；真实不存在编码（有前置 reject 和仅 Enter 后 reject 两种）、错误焦点/归属、错误名称/联动、Enter 关闭 Drawer、仍是原搜索值。对未知值不允许选择首项或继续填写；实际 CLI 事件与独立 UI 回读是证据。此处是研发验收设计，不声称真实内网控件已验证。

## R59：有限认证模式

auth.login.mode 决定固定的认证时序，非任意 steps/按键列表；共同 controls username/password/login、login page、成功认证页 marker、可选 failure/expired。三个变体：
- password-only：填用户名密码，点击登录一次，核对登录页消失及认证成功；无 captcha/captchaRequest/captchaReady，stdin 凭证不要求验证码。
- fixed-captcha：用户本次提供固定验证码，验证登录页与实际输入控件，填三项并登录；不得主动请求验证码，不要求 captchaReady。
- request-captcha：原 V035 时序，请求前未就绪、点击请求一次、正向 captchaReady（含动态 namePattern）、填验证码后再确认、登录。

缺少本模式必需控件、错误混合模式在 inspect 拒绝；缺必需凭证在 open 前拒绝；未使用的凭证不输出、不写入知识。复用现有统一 Resolver/native session/HTTPS 及失败、失效检查；身份水印/expectedIdentity 不使用。独立 inspect-auth/verify-login/logout-auth 按指定 authId 及 auth 摘要；成功 AUTHENTICATED 而非 FORM_READY。普通和固定验证码变体各有独立虚构 page/auth 示例，A/B 仍共享 default 请求验证码流程。v1 adapter 继续按原 request-captcha，原文件/digest/执行行为保持。真实测试三种模式独立登录/退出、失败/过期、缺凭证/错误组合及 HTTPS；不扩展 SSO、跨域身份系统。

## R60：不可变修订、证据、首次准入及稳定生效

### 1. 三类事实分离（仍六类知识）

- 配置：auth/navigation/page/component/business 的 revision JSON 不可覆盖；verification 只保存**声明的 gaps**（必要未知/未解决项），不在资产 JSON 内写可变状态、成功 evidence 或“VERIFIED”标记。字段/happyPath/logout 同理。消除阻塞 gaps 或改任何配置，生成新 revision；已探索事实可以在固化最终候选时清除已实际解决的 gaps，不得删除未知项。成功执行不会修改该 revision。
- 经验：独立不可变 experience 记录精确 subject（kind/id/revision/contentHash）、coverage（具体目标修订+asset/binding/stage/happy-path/logout 部分）、outcome/mode、报告 ref+hash、CLI/组件版本、实际观察；experience.verification.status=VERIFIED 仅表示记录依据已核实，不是主体稳定。失败/UNKNOWN、记录未核实、HYBRID 不能作为确定性成功；Agent 探索的实际成功记录可作为候选首次准入证据（不得声称确定性成功）。追加成功证据不改被证明的 asset；更正错误证据追加新记录，并用 catalog.revokedEvidence 精确登记撤销的 evidence ref/hash（原记录不删不改），同一次原子 generation 更新使相关 manifest 停止准入，禁止自动沿用错误记录。
- 选择与生效：每系统原 catalog（active revision 映射 + verifiedBusinesses）；候选 manifest 是一次解析快照/证明清单，不是第七类知识。按 admissionDigest 保存 manifests/<digest>.json，含业务、精确配置 contentHash、选定探索 evidence ref+hash、compilerVersion、planDigest、admissionDigest。稳定证明由 catalog.verifiedBusinesses 指向该 manifest 与实际确定性成功 experience（proof 的精确 hash）；不额外建数据库、状态平台。

### 2. 状态转换

| 状态（派生，不修改修订） | 必要条件及可执行性 |
|---|---|
| DRAFT | 创建/修改候选，必要 gaps 或无证据；不可执行 |
| STRUCTURE_VALID | Schema、引用/语义、编译通过；不代表实测，不可执行 |
| EXPLORATION_VERIFIED | 精确候选无必要 gaps，实际 Agent 探索对所有必要公共知识、该业务每个 binding/非持久 stage/happy-path 有成功证据，且适用于本次系统/组件/CLI；可进入显式候选 inspect |
| READY_FOR_USER_CONFIRMATION | 上述条件满足、候选 manifest 固化、展示确认摘要及无持久副作用；用户未确认前 CLI=0 |
| DETERMINISTIC_VERIFIED | 用户确认同一候选 admissionDigest、单次原执行器实际 FORM_READY、所有必需及已提供字段和只读观察最终回读、内部模型0、无 Agent 接管；保存原报告及对应成功 experience；尚不自动稳定 |
| STABLE | 校验本次候选成功证据及受影响业务全量验证，用户/内网操作者执行 promote，原子切 catalog；正常 run 直接复用 |
| FAILED/UNKNOWN | 本次候选实测失败/未知，追加原始失败报告及记录，原稳定 catalog 与修订不变；修正后新候选，不自动重试 |

首次运行**不要求先有确定性成功**。Agent 真实探索/全字段回读（AGENT/EXPLORATION）先生成候选最终字节、重读、将观察与精确配置核对后附证据；若探索不能证明某规则适用，保留 gaps 并只补缺口。显式候选 run 使用原 executor，candidate=true，保留独立报告。候选实际验收须用完整测试输入覆盖所有绑定（含可选字段的适用样例），否则不得 promote。候选验证失败不能覆盖稳定资产，不能自动接管。单独认证验证 AUTHENTICATED 可以作为 auth 局部验证依据，不能作为业务 FORM_READY 或稳定业务证明。共享 recipe 证据只证明该 recipe 在对应实际环境行为；每一业务 binding、stage、happy-path 都需要自身适用性和实际读回证据。不得因另一个字段或业务成功而批量标记。

### 3. 摘要与证据关联（避免循环）

contentHash=SHA256(不可变 JSON 文件实际 UTF-8 字节)；同 revision 不允许字节变化。候选目录与稳定目录迁移/复制必须原字节一致，冲突拒绝。planDigest=SHA256(编译契约版本、system/business、按 kind/id 排序的实际配置引用及 contentHash、不含本次输入值的符号化规范 IR 的确定性 JSON)，不包含经验/报告/manifest/cat generation/Markdown/本次凭证数据。admissionDigest=SHA256(planDigest + 排序后的**本次选定探索证据**精确引用及 contentHash，采用确定性 JSON 长度分隔)，作为 confirmDigest；计算 manifest 自身摘要时不把 admissionDigest 字段加入输入，不含未来确定性结果。报告保存 planDigest、admissionDigest、candidate 标志、实际配置清单、原状态/metrics/字段结果；reportHash 对已落盘原报告实际字节。成功 experience 引用同一 admissionDigest/planDigest 和原报告 hash，追加后两个摘要不变。候选 manifest 不修改；promote 仅把已验证候选字节复制到稳定目录并切 catalog，正常 inspect 重用该 manifest（同一 closure/IR、探索证据、编译契约版本），核验确定性 proof 与原报告。若任何引用、相关 evidence、编译契约或内容变更/证据撤销，旧 proof 不再适用，要求重新候选验证及确认，不能默默重新计算或回退。无关业务/经验追加不改变既有 manifest。

共享知识变更时按拟生效 catalog 解析受影响业务；每个引用者都有自己的 manifest + 实际确定性成功 proof，缺任一个则整体不 promote。原稳定 catalog 继续可用；已明确发现稳定资产不再适用时对受影响任务 STOPPED，不因回退就宣称环境仍兼容。generation 比较及原子写保持原 T02 设计，成功后仍需用户确认具体摘要才运行。回滚指向旧 revision/manifest/proof 并检查现环境适用性，不改历史文件。候选与稳定只读取固定闭包，运行中无热更新。

本次 schemaVersion=2 尚未发布、尚无已部署 v2 知识，R56—R60 对未发布设计的结构调整不涉及已有 v2 迁移；仅需兼容既有 V0.3.5 v1 资产。Schema 提供 contentRef、coverage、candidateManifest、stableProof、catalog 等结构；跨对象关系、覆盖完整性、哈希、证据与原报告真实性、前置状态及 promotion gate 由 T08/T10 语义验证实现，不能只靠 Schema 通过。示例 catalog.active/verifiedBusinesses 均为空，candidateSelection 只是草稿索引；全部真实验证 gaps 保留，不伪造哈希证明/成功报告。结构测试中的占位 hash 与 proof 仅用于测试 Schema，禁止当运行证据。

## 迁移补充（T02/T11）

v1 原目录完整备份、逐文件 SHA256、复制所有已有合法普通文件（包括额外本地补充 Markdown 经验、系统/业务说明、未知扩展笔记及原有脱敏报告），不只复制 loader 固定的10个文件。保留相对路径、字节、原目录；外网不读取/上传真实内网内容；内网如另有用户明确指定的补充 Markdown 目录，迁移时逐文件保留在 legacy/notes/<逻辑目录名>/ 并纳入清单，不扫描整个磁盘；不把旧 Markdown 自动转成可执行 JSON 或丢弃。工作区 legacy 原样读取时旧10文件 digest 不变；附加 Markdown 供内网 Agent 人工理解，不纳入旧执行 digest，也不授予执行验证状态。迁移时明确列出文件数、额外 MD 数、冲突、无法复制的文件（非法路径/链接/损坏等）；任何可能丢失的内容停止自动迁移，保留源文件并人工处理。不复制运行临时目录或凭证配置到模板/知识；已有敏感本地笔记需留在受控内网备份并提示人工脱敏，不自动外传或删除。升级、重复迁移、恢复以完整清单哈希核对，验收必须覆盖自定义 Markdown、中文路径、额外文件和旧资产可直接执行。
