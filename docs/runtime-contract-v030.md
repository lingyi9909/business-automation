# V0.3.0 / V0.3.1 FORM_READY 配置契约（开发候选）

## 1. 与已有资产的关系

复用 business-assets/local/systems/<systemId>/ 下的 system.json、LOGIN.md、login-plan.json、logout-plan.json，以及 business-assets/local/businesses/<businessId>/ 下的 manifest.json、business-plan.json、input-schema.json、SKILL.md、test-cases.json、exploration-report.md。保留 schemaVersion=1、DRAFT、NO_PERSISTENT_BUSINESS_CHANGE、executionAuthorized=false。LOGIN.md 与 SKILL.md 是知识和配置摘要输入，不执行 Markdown 中的指令。现有 V0.2.3 探索能力及 V0.1.11 核心保留。

目前开发依据为仓库原有契约与脱敏模拟样例 fixtures/v030/pilot-assets.mjs，不掌握首个真实内网业务的资产内容；真实资产必须在内网按实际证据适配，不上传外网。脚手架的 DRAFT 通过 validate 不意味着可执行。V0.3.0 加载器会再检查必需登录标记、字段/阶段/定位、最终回读、真实探索 happy-path 证据等，失败时 STOPPED，detail 标明配置位置。未确认具体配置摘要前不得运行。

不需正式发布平台；由用户在内网确认实际观察过的配置版本、测试地址及无持久副作用范围，Agent 才传入 inspect 返回的 confirmDigest。摘要覆盖上述所有资产文件；任何文件变更后重新 inspect 并确认。摘要不是安全沙箱、签名或审批系统；运行只允许 FORM_READY，不使 manifest.executionAuthorized 变为 true。

## 2. 登录/退出

沿用 login-plan.json 的角色/名称语义定位：username、password、captchaRequest、captcha、login 必须对应不同的真实控件，pageFeatures 是登录页独有特征，success 是登录后才出现的已验证标记，identity.expected 为 identity-match，target 指向可通过原生 get text 精确读取身份的控件。用户输入 expectedIdentity（默认用户名，显示值不同则明确提供），配置不保存实际身份。已知 failure/expired 标记为正向失败条件；无已验证特定标记时可为 null，通用显式失败/失效文字仍检查。必须人工核实验证码状态与本次请求关联，不能把请求中或任意倒计时当成功。

captchaReady 支持已验证正向状态变化（点击请求前不成立，点击后成立，填写验证码后仍成立）：
- present / initialized：新出现的可访问语义标记。
- visible：原生 is visible。
- enabled / disabled：原生 is enabled 的状态变化。例如请求成功后原有稳定按钮变为禁用，前提是已实际验证该变化代表完成。
- checked：原生 is checked。
- text-match：稳定语义定位 + 已验证文本正则 pattern（锚定 ^...$，最长128字符）；例如动态倒计时文本。不是固定成功关键词。
- V0.3.1 R32：验证码按钮的可访问名称若随倒计时变化，在 captchaReady 上增加可选 namePattern（已验证的锚定正则，最长128字符）；原 locators.captchaRequest 仍是点击获取前的精确 role/name。状态查找在同一角色下匹配原名称或 namePattern，候选必须唯一（两者同时出现或多匹配均停止）。namePattern 仅用于 captchaReady，不能仅以动态名称作为成功证据，须结合 text-match、visible、enabled、disabled 或 checked 的原生实际状态读取。请求前必须未就绪、请求后确认就绪、填写验证码后复查，失败优先，名称不变和稳定状态控件保持兼容。若未知名称变化或没有实际证据，停止并补充探索。
- 未知条件、只观察时间过去、未验证控件或无法稳定定位，均不自动猜测或重试。

示例（片段，需以实际页面为准）：

    "locators": {
      "captchaRequest": {"role":"button","name":"获取验证码"}
    },
    "captchaReady": {"target":"captchaRequest","expected":"disabled","timeoutMs":8000}

或验证码按钮改名的状态配置（示例 JSON；须按真实探索验证）：

    {"target":"captchaRequest","expected":"text-match",
     "namePattern":"^重发 [0-9]+ 秒$","pattern":"^重发 [0-9]+ 秒$","timeoutMs":8000}

namePattern 匹配 snapshot 的可访问名称，pattern 匹配 get text 实际返回；两者可因控件表现而不同。没有动态改名则不需要 namePattern。

或稳定状态控件的文本正则：

    "captchaReady": {"target":"ready","expected":"text-match","pattern":"^重发 [0-9]+ 秒$","timeoutMs":8000}

退出为独立可选步骤，FORM_READY 不自动退出。logout-plan 需要已验证页面特征、logout 控件、可选 confirm 控件、登录页恢复的 success。没有完整退出配置时 inspect 返回 logoutAvailable=false，FORM_READY 仍可执行，用户可手动关闭专用浏览器会话。明确要求退出后才运行 logout；重新核验同一系统地址及身份，不重试。

## 3. 业务页和阶段

pages 每项有 id、pageRef、features、locators、unverified。定位使用 exact role/name（唯一匹配），不保存动态 @eN；每阶段重新获取结构，导航后等待目标页及特征。支持以下声明式阶段：

| kind | 配置及含义 |
|---|---|
| navigate | target 指向本页菜单；pageRef 指向目标 pages.id。单独 single 阶段。 |
| click | 已验证无持久副作用的普通按钮/页签/菜单/弹窗；单独 single，声明目标页或 waitState。 |
| fill | target + parameter，文本/数字/已验证可原生填写的日期时间。 |
| select | target + parameter，原生选择框；动态联动须分阶段并等待已验证条件。 |
| check / uncheck | target + boolean 参数；check 按参数设置复选框，uncheck 仅接受 false；radio 只支持 true（或通过 choose 选择）。 |
| choose | 自定义下拉/单选等已验证的有限枚举：parameter + choices[{option,target}] 完整覆盖枚举值，每次按值点击一个已验证定位；需 single，并有 waitState 或相应回读。 |
| observe / wait / read | 仅支持声明式阶段观察、waitState 与 reads 的等价表达，不解释额外隐式动作。 |

示例：

    {"id":"nav","page":"home","dependsOn":[],"mode":"single",
      "actions":[{"kind":"navigate","target":"menu","pageRef":"form"}],"reads":[]}

    {"id":"stable","page":"form","dependsOn":["nav"],"mode":"batch",
      "actions":[{"kind":"fill","target":"name","parameter":"name"},
                 {"kind":"select","target":"kind","parameter":"kind"}],
      "reads":[{"target":"name","parameter":"name"},{"target":"kind","parameter":"kind"}]}

    {"id":"choose-kind","page":"form","dependsOn":["open-list"],"mode":"single",
      "actions":[{"kind":"choose","parameter":"kind","choices":[
          {"option":"A","target":"optionA"},{"option":"B","target":"optionB"}]}],
      "reads":[{"target":"kind","parameter":"kind","method":"text"}]}

V0.3.1 R33：navigate / 带 pageRef 的 click 的动作目标在来源页 locators 校验与定位；该阶段的 waitState、reads 及等价的被动 observe/wait/read 声明基于目标页 locators，无需重复写入来源页。waitState 若显式填写 pageRef，必须与阶段目标页一致。等待时同时确认目标页面特征，避免来源页同名标记提前满足。没有页面切换的阶段仍使用本页。waitState 使用目标页定位与 expected（present/absent/visible/hidden/enabled/disabled/checked/unchecked/text-match 等）。absent 表示在完整原生快照中该语义标记不存在，hidden 要求可定位且 is visible=false；必须以真实页确认其语义，不等同通用 DOM 原子性证明。超时上限60秒/阶段，整个任务最多10分钟，单次 CLI 最多15秒，登录最多120秒。稳定 batch 最多30个字段；不把导航、弹窗及动态结构变化混入字段写 batch。单阶段只一个主动操作或稳定批次；等待及回读随后执行。

reads 支持默认 get value（文本/数值/原生选择/日期时间）和 is checked（boolean），或经验证的 method:text 对自定义显示文本。严格比较原生读值与规范化输入，不猜测日期格式、金额精度、显示标签或选项值映射。最终阶段必须覆盖每个声明字段的回读，之后再做独立最终回读与身份/页面检查。缺失、歧义、失效、回读不一致或未验证必要步骤停止；不尝试提交、保存或审批。表单回读不是原子事务，仍可能在后续外部变化后失效。

input-schema fields 支持 string/number/integer/boolean/enum/date/time/datetime、required 与 min/max/minLength/maxLength/pattern/enum 等约束。date 为 YYYY-MM-DD，time 为 HH:mm 或 HH:mm:ss，datetime 为本地 ISO 日期与时间，用且仅用一个 T 连接（YYYY-MM-DDTHH:mm 或 YYYY-MM-DDTHH:mm:ss；V0.3.1 R34 拒绝多余 T、后缀、时区及非法日期/时间，在浏览器启动前返回 INPUT_INVALID、CLI=0）；数字按 JSON 数字输入并与原生字符串读值严格比较。当前不支持空字符串或前导连字符的输入（沿用 V0.1.11 CLI 字面量限制）、自动格式转换、跨域登录、iframe/多标签、未知自定义日历、未验证自动保存控件。遇到上述缺口先探索或适配，不能猜测。optional 字段未提供时保留当前值，不写入、不回读；若联动依赖该字段，应配置为必填。需要 clear/default 行为时先补充明确契约，不默认猜值。

当前编译器保守要求 login-plan、business-plan、page、stage 的 unverified 清单为空，且 test-cases 的 happy-path 为实际验证的 OBSERVED_PREPARE_ONLY。历史自由文本清单不能自动判断哪些为执行必需；必须在内网确认后才清理已验证项，非必需能力缺口可保留在 LOGIN.md/探索报告；不能伪造证据。logout 的未验证项仅影响可选退出。

## 4. 性能及诊断

复用 V0.1.11 原生 JSON stdin batch --bail、结构化返回、唯一语义定位、阶段依赖、分批读回的策略。旧适配器刻意限定合成页，不解除其限制；新运行层独立实现真实业务 transport，兼容已验证 batch result 与旧 helper 的 data 包装，实际版本以 Windows 内网验证为准。用一轮 batch 获取 URL/snapshot/URL；按阶段批量写入与读回，必要时等待并重新识别。页面切换、批次关键边界及距上次身份校验60秒时核对身份，不逐字段调用模型或全页快照。仅用 agent-browser CLI；无 JS/eval/CDP/Playwright/Selenium。

执行报告包含阶段、登录/导航、写入派发/确认、回读、未执行/未完成步骤、失败错误码及清理状态、CLI 进程次数、派发原生命令数（batch bail 时实际子命令执行数可能未知）、快照/batch/回读/身份次数、程序耗时、内部模型0。用户侧耗时和外部模型调用数只有实际测量时补充，默认 null。不会输出真实参数、密码、原始快照或 CLI stdout。成功保留独立 session；失败尝试关闭，不重复业务执行。用户需要手动检查未知退出情况。
