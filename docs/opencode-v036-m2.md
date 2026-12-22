# V0.3.6-dev.m2：公共知识解析、编译及独立认证

M1 已验收基线 bc06b4afdb72deb95b286635b90434508d59790c。按已审核 docs/design-v036 设计增量研发 M2。没有改 Schema、Workspace 格式、原执行器框架、Code-Harness，未开始 M3—M5。V1 原有资产与 FORM_READY 入口保持兼容；**V2 普通业务只可编译、不能通过正式入口运行**。本轮实际 V2 业务使用隔离虚构 fixture 在测试进程调用同一个原执行器；不存在 CLI 试运行/绕过 admission 的开关。

## 1. 代码与执行链

| 模块 | M2 职责 |
|---|---|
| business-knowledge.mjs | M1 结构/引用闭包，认证角色静态检查，按需提供原字节哈希所对应的已冻结记录 |
| business-knowledge-compile.mjs | auth/page/navigation/component/business 解析与内存 lowering；共享修订、字段槽位、符号化 IR、planDigest |
| business-runtime-assets.mjs | 原 compileAssets 的阶段编译逻辑抽取为 compileStages；原 V1 validateDraft 和实际执行证据检查不改；V2 输入依赖/映射检查 |
| business-runtime.mjs | 同一 Resolver 供认证及业务使用；认证 mode、实际控件类型、目标页 marker、退出、父容器状态；仍原 stages/metrics/reads 运行 |
| business-knowledge-auth.mjs | 明确限定独立认证的本地探索证据检查、用户确认摘要及会话绑定，不授予业务执行 |
| business-knowledge-cli.mjs / business-run.mjs | knowledge compile、inspect-auth/verify-login/logout-auth；普通 V2 run/inspect/logout 仍拒绝 |
| 四个公共 Skill / AGENTS | 按实际资产根目录读取 V1；区分 V2 候选、已编译与可运行；不重做 M4 探索及经验回写 |

解析：M1 校验引用闭包、精确修订/实际字节 SHA256，冻结解析记录；按 systemId 隔离。编译：按真实 page parent 解析 root/descendant/portal，公共 route 按前后页连续展开；search 展开相邻 nav-fill/nav-press，检查输入真实值，focus + Enter，等待目标结果。普通 menu/Tab/click/overlay/等待都复用原阶段；同一业务各字段按 recipe slots + slotDefaults + binding 的相对 scope 合并。只复制内存对象，不修改 recipe 或生成伪 v1 JSON/Markdown/验证证据。依赖、已支持的 field/batch/click/final-readback 在原 IR 中执行。每个字段即时和最终读回，业务退出不是默认动作。

页面 scope：root 独立；descendant 的 scope 是相对父 DOM 子树的选择器，沿父链组合；portal 使用自身全局稳定容器而非拼接 Drawer/Modal 的父选择器，保留父容器存在/可见/唯一性检查。R61 明确 readyScope 在三种 scopeMode 下均是从 document 根解析的完整、实际验证的稳定 CSS 选择器，原样编译，不拼接父路径、不推断相对/绝对；“绝对”不要求从 html 起写。readyScope 缺省时仍校验有效 scope 和页面 features。父容器、当前容器与已配置的 readyScope 必须实际唯一且可见。字段/feature/locator.scope 仍为各自相对作用域，不改变 V1 契约。页特征与目标定位失败、歧义、父作用域丢失、未知浮层均停止。动态关联 ID 仅运行读取，不持久保存。M2 使用已支持的非持久化操作；M3 的动态已有行/新增行不提前实现。

R61 后 compilerVersion=v2-m2.2；V2 旧确认摘要不自动沿用，实际证据需按新摘要及实际适用性重新核对，不改 V1 十文件摘要。planDigest=SHA256(确定性 JSON：compilerVersion、systemId、entryKind/id、实际闭包精确引用和 contentHash、规范化符号 IR 及 stageSources)。Map/RegExp 显式转换为可序列化形状；key 排序，阶段/字段顺序保留。无关业务或经验追加不参与摘要；实际被引用修订、槽位/阶段变化导致摘要变化。planDigest 不是 M4 业务 admissionDigest；仅编译成功不允许 V2 业务执行。正式报告记录 knowledgeSources 与 stageSources（stage 映射回源知识/步骤/字段）。无 Markdown 动态解释、无运行时模型。

## 2. 继续使用原资产

先按 opencode-v036-m1.md 初始化/迁移独立 BA_WORKSPACE。启动时保留该目录，安装程序可升级替换。全部公共 Skill 首先读取：

~~~powershell
node scripts/business-project.mjs asset-root
node scripts/business-run.mjs list
~~~

asset-root 返回实际 V1 legacy 目录；scaffold 从当前安装模板生成到实际根目录。列表中的 schemaVersion=1/source=legacy 是兼容资产；schemaVersion=2/source=candidate 或 stable 是知识记录，executionAuthorized=false，不能直接选择运行。对 V1 继续原 inspect/用户确认/run/logout。不得读取安装目录旧模板来替代已沉淀资产，不因 V2 候选尚未就绪就重复完整探索。保留额外 Markdown 与旧10文件 digest。

## 3. V2 编译检查（不运行）

沿用 M1 knowledge put/validate/validate-asset；selection JSON 是 contentRef 数组（kind/id/revision/contentHash），仅选定本系统修订，未选定的按 catalog 读取。

~~~powershell
node scripts/business-project.mjs knowledge compile m2-demo register-a 'D:\本地草稿\selection.json'
~~~

真实 V2 内网资产由用户在内网按契约填写；仓库只有虚构 examples。可运行的 M2 fixture 位于 fixtures/v033/m2-knowledge.mjs（所有配置初始有 gaps、catalog 空，禁止直接导入当稳定业务），两条业务共享 request-captcha auth/common navigation/list/records/table/drawer/modal/popup/5条组件 recipe；业务名/定位及导航 branch 差异独立。使用它的测试不是真实内网业务。原 design-v036/workspace-example.json 含 M3 的 Type-Enter、observe、动态行，M2 compile 明确报 KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED。

已支持 lowering 的子集：fill/select/check/uncheck/choose、原 picker input/panel（含范围在契约可表达时）、aria-controls 归属的旧 dynamic-select（原 click/有界键盘及已支持搜索 fill，精确 title；多选必须显式验证原 Escape 关闭方式），原读回 exact/label/set/range。业务映射仅在搜索关键词和精确选中标签等价、或已验证同值策略时允许；不支持独立 query/label、code-name 解析。已实现结构/编译不等于每一种实际组件形态均已验证。虚拟遮挡降级、Type-Enter、verified-exact-input、观察联动、动态行/新增行、未知 owner/close 模式仍显式拒绝。非标准 Ant Checkbox 隐藏 input 在本机 CLI 判 visible=false：没有放宽可见性或强行操作，实际完整 fixture 使用 Ant Form 中可见的标准原生 checkbox（非 Ant Checkbox 组件）；其余 Input/InputNumber/Select/DatePicker/Tabs/Table/Drawer/Modal/Popover 为真实 Ant。详细能力矩阵与原生证据见 build-test-v036-m2.md。

## 4. 独立认证（仅认证）

三种 mode：
- password-only：用户名、密码，不需要验证码。
- fixed-captcha：用户名、密码、用户本次验证码，不请求验证码。
- request-captcha：用户名、密码、主动请求一次验证码、正向状态变化、验证码填写及就绪复核。

Role 与操作类型显式不兼容在结构/编译阶段拒绝；CSS/ID 等实际匹配唯一、可见、可操作、类型、readonly 再填写/点击。用户名/验证码不得写入实际 password input。统一 Resolver 支持 CSS/ID/testid/Label/Role/Placeholder 及 scope。实际认证成功要求目标页特征及登录页消失，失败/过期优先。AUTHENTICATED 仅认证成功，finalBusinessStatus=NOT_RUN；不做身份水印/用户名校验。HTTPS 测试默认允许自签名证书，严格验证仍可选。证书失败报告 HTTPS_CERTIFICATE_ERROR；登录页/控件失败、AUTH_CONTROL_TYPE_MISMATCH、AUTH_CONTROL_NOT_OPERABLE、CAPTCHA_READY_TIMEOUT、LOGIN_FAILED、AUTH_SUCCESS_MARKER_NOT_RECOGNIZED 区分。

正式认证入口需要实际已有探索证据和具体确认摘要，不能凭结构合法或用户文字宣称 VERIFIED 直接运行：
- 本地 auth 及必要 page 的最终修订没有必要 gaps；实际探索报告与这些精确字节对应。
- 以已审核 experience Schema 保存成功记录（outcome=SUCCESS，mode=EXPLORATION/AGENT，verification.status=VERIFIED，gaps=[]，subject=精确 auth contentRef，coverage 覆盖登录相关 auth/page 的 asset 部分，退出另有 auth logout 部分及相关 page）。必须有真实原生 UI 观察、observedAt、实际 cliVersion、reportRef/reportHash。M2 只校验已记录证据的精确绑定/内容、版本及用户确认，不自动判断人或模型是否真实观察过；不得伪造证据。通用候选准入、证据生成、回写和 promotion 仍 M4。
- 原报告位于 workspace/reports/<reportRef>.json，最小字段为 systemId、authId、planDigest、knowledgeSources（原顺序精确引用数组）、environment=test、addressHash（规范 URL href 的 SHA256，不保存原地址）、status=AUTHENTICATED 或 LOGGED_OUT、login 或 logout=VERIFIED、executionMode=AGENT 或独立 EXPLORATION、identityVerification=NOT_REQUIRED、submissionAuthorized=false、cliVersion。reportHash 对实际 UTF-8 字节；经验存储用 knowledge put。报告无凭证、无原始敏感快照。实际版本不匹配必须停止；不要编造观察记录或删除必要 gaps。
- spec 文件仅保存 {"selection":[精确 contentRef...],"evidence":[精确 experience ref/hash...]}，不含凭证或地址。inspect-auth 可读取该文件并展示 planDigest、确认 digest、来源、缺口、认证模式。无有效证据返回 AUTH_KNOWLEDGE_NOT_READY，不能运行；退出可单独未就绪，不影响已证实登录。

~~~powershell
node scripts/business-run.mjs inspect-auth m2-demo password-only 'D:\本地草稿\auth-spec.json'
# 仅 READY_FOR_USER_CONFIRMATION 后，由用户明确确认该 digest、地址和测试范围；
# 本次输入 stdin JSON，字段 environment/test, address, credentials, confirmDigest,
# 可选 ignoreHttpsErrors。不要保存实际用户名密码验证码。
node scripts/business-run.mjs verify-login m2-demo password-only 'D:\本地草稿\auth-spec.json'
# 上一条命令应接收本次 JSON stdin；不要在命令行传递凭证。
# 成功后，如用户要求退出，在相同 spec、address、confirmDigest、session 的 stdin JSON 下：
node scripts/business-run.mjs logout-auth m2-demo password-only 'D:\本地草稿\auth-spec.json'
~~~

以上 verify-login/logout-auth 行是 stdin 调用入口示例，实际由本地 Agent 安全序列化当前对话 JSON 管道（沿用原 business-execution Skill），不能裸执行等待无输入。inspect 不启动浏览器；verify 验证本地报告 hash、精确引用、撤销记录、地址 hash、确认摘要、安装 CLI 实际版本再新建独立浏览器。成功保留会话，并在本地 reports/auth-sessions 记录非凭证绑定（系统、authId、确认摘要、planDigest、地址 hash、session、证书策略）。logout 检查同一绑定、退出证据及版本，消费一次 receipt，未知状态不重试；实际登录页恢复后关闭会话。不会触发业务步骤或改 Catalog。没有退出证据可手动关闭专用浏览器，不冒充 LOGGED_OUT。

## 5. 验收环境和下一阶段

Mac Node26.0.0、agent-browser0.45.0、真实 Ant Design5.27.6 / React18.3.1。实际 V2 fixture 测试调用 compileKnowledge/compileKnowledgeAuth + 原 runBusiness/logoutBusiness；独立认证证据专项在同一虚构系统真实探索后调用正式 auth helper，证据只在临时目录，不发布。Windows Node24、内网实际 CLI 与真实业务仍待现场确认。M3/M4/M5 未完成；不提供 V2 普通执行或 promotion。无新依赖、不保存/提交/审批、不修改 Code-Harness。

## 6. R61—R63 定向整改说明

- 例如 list.scope = section[data-testid="list"]；records.scope = section[data-testid="records"]（相对），records.readyScope = section[data-testid="list"] section[data-testid="records"]（完整）；table 的 scope 同样相对 records，而其 readyScope 为完整三级路径及实际状态谓词。Portal 的 scope/readyScope 均为自身挂载点的独立选择器，parent 仍作逻辑归属与状态检查。禁止使用字符串包含推测是否需要拼接；如过去自行配置了相对 readyScope，需局部改为实际验证的完整选择器，不需要全系统探索。已有 V1 原始资产、Workspace 和 Schema 字节不变。
- 首次 open 使用原执行器 15000ms 上限；独立探索测试普通原生命令仍 5000ms，不重试启动或登录，不改全局 Chrome。退出前先验证真实会话是否已经回到登录页；过期返回 LOGIN_EXPIRED，其他未就绪页面 AUTH_PAGE_NOT_READY，均不点击退出或确认。退出 receipt 仍一次消费，未知/失败不重试。
- R63 metrics.phases 按实际阶段记录 CLI/Snapshot/Batch/命令种类/读回/耗时；metrics.components 的增量是 field 阶段子集，不重复累加。不删检查、不改执行策略。详见 [R61—R63 独立复审报告](build-test-v036-m2-r61-r63.md)。
