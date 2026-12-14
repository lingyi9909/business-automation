# V0.3.2 FORM_READY 增量配置契约（研发候选）

在 V0.3.1 的 [原契约](runtime-contract-v030.md) 上，仅覆盖以下规则。其他文件名、schemaVersion=1、DRAFT 元数据、系统/业务分离、摘要确认、输入格式、唯一定位、目标页等待、最终回读及 T15 保持不变。旧契约中与身份校验冲突的条目以本文为准。

## R35 登录和退出

login-plan.json 的 identity 可缺省、null 或保留旧配置，不参与正常执行，旧 identity 引用不再阻塞。旧 steps 字段保留为格式兼容元数据（其中身份步骤名不代表执行器实际调用）。登录成功以真实观察的 success marker + 登录页恢复检测为准；验证码仍需实际状态从未就绪转为就绪，保持 R32 namePattern。每个任务独立 session。利用现有快照识别显式失败、会话失效及返回登录页面，不查询用户名。已配置的被动状态（present/initialized/authenticated/logged-out/failed/expired 或 absent）可根据本次完整快照中精确 role/name 的结构化节点确认；无 ref 的 alert 也可识别，不把无 ref 的节点用于点击或实际 enabled/visible/text 状态读取。credentials 仅 username/password/captcha，旧 expectedIdentity 被忽略。logout 只检查认证页特征、退出动作及登录页恢复，不校验用户名。报告 login=VERIFIED 表示登录结果验证，identityVerification=NOT_REQUIRED、metrics.identityChecks=0，不表示精确身份已核验。

历史 unverified 中明确、单独的 identity / identity-match / login.identity / 用户名匹配 / 身份校验 / 登录身份校验 / 身份读取 / 用户名读取等短项（可附“未验证”“不可读取”“不可用”）不再阻塞；原文保留。其他必要 unknown 仍阻塞。login/logout/business-plan/page/stage 可选 deferred 字符串数组，仅记录本轮明确不需要的能力，如保存提交审批；保留原事项及不在范围理由，不将必要未知项移入以绕过检查。

## R36 组合式导航

导航仍采用分阶段 single。原 navigate、click、choose 继续可用；已验证可交互的 heading、generic、text 等非标准角色可通过实际唯一 role/name 识别并点击（必须有原生 ref、实际交互证据；普通不可交互文本不保证可点击）。禁止保存/提交/审批等持久动作。多级菜单使用 click + waitState，再 navigate。搜索导航示例：

    {"id":"search-fill","page":"home","dependsOn":[],"mode":"single",
      "actions":[{"kind":"nav-fill","target":"search","keyword":"测试业务"}],"reads":[]}
    {"id":"search-enter","page":"home","dependsOn":["search-fill"],"mode":"single",
      "actions":[{"kind":"nav-press","target":"search","key":"Enter"}],
      "waitState":{"target":"result","expected":"present","timeoutMs":8000},"reads":[]}
    {"id":"navigate","page":"home","dependsOn":["search-enter"],"mode":"single",
      "actions":[{"kind":"navigate","target":"result","pageRef":"form"}],"reads":[]}

home.locators：search={role:"textbox",name:"业务搜索"}；result={role:"heading",name:"测试业务"}。form.features 填实际目标页独有特征。keyword 是业务导航常量，不是业务参数，不可存凭证或业务数据。nav-fill/nav-press 仅用于在业务写入之前的已验证导航；nav-press 必须紧接同页同控件 nav-fill 且依赖该阶段，须有结果等待，且只允许 Enter。运行时回读搜索值，唯一定位后在同批先 focus 再 press Enter，不支持任意按键或业务表单回车。结果等待/点击重新 snapshot，歧义、超时、目标页不符停止。目标页等待及读回保留 R33 语义。

## R37 动态下拉

原生 HTML select 用 select；固定枚举自定义选择用 choose；动态、搜索式、单选自定义组件用 dynamic-select。单独 single 阶段，必须有本阶段读回；最终读回也覆盖该参数。示例：

    {"id":"category","page":"form","dependsOn":["navigate"],"mode":"single",
      "actions":[{"kind":"dynamic-select","target":"category","parameter":"category",
        "dynamic":{"scope":"#dynamic-options","optionRole":"option",
          "searchTarget":"categorySearch","labels":[{"input":"org-7","label":"机构甲"}]}}],
      "waitState":{"target":"childReady","expected":"present","timeoutMs":8000},
      "reads":[{"target":"categoryValue","parameter":"category","method":"text","compare":"label"}]}

form.locators：category 为展开控件实际 role/name；categorySearch 为实际可填写搜索框；categoryValue 为选中后稳定显示控件；childReady 为真实联动完成标记。input-schema 的 category 可用 string（无需枚举）；支持 string/number/integer/enum。scope 为实际已验证唯一列表 CSS 选择器（单个 #id、.class 或属性选择器，也可用已验证的 .ant-select-dropdown:not(.ant-select-dropdown-hidden)；禁止动态 @eN、JS、组合 selector 列表等）。原生 get count 确认匹配1个，is visible 验证打开状态，snapshot -s 只以该范围当前快照树实际出现的结构化 ref 为候选；某些 CLI（实测 0.45.0）的 refs 字典仍保留范围外全局引用，不能直接遍历字典选中同名项。不可用稳定唯一列表范围时，保留缺口，不退化成全页猜选。optionRole 为实际选项角色，精确匹配 role+name；searchTarget 可省略（无搜索直接等待）；labels 为有限、可选且已验证的输入→显示名称映射，无映射时直接用输入字符串精确匹配。不要预先枚举全部动态值。

程序先确认列表未打开，再点击展开，等待唯一可见列表，必要时填入目标名称搜索，轮询实际 scoped snapshot，唯一可见选项点击；重新观察列表关闭，然后执行本阶段 waitState 及 reads。compare:"label" 比较映射后的显示名称，否则原始输入；最终 reads 同样配置。字段值不匹配、下拉歧义/不存在/未关闭、会话失效均停止。动态范围与 searchTarget 必须由真实探索验证，若需要滚动虚拟列表、分页、异步搜索独立关键字、特殊自定义控件、多选/标签或非唯一 CSS scope，当前未实现，不猜测、不使用 JS。配置阶段 timeoutMs 覆盖动态展开、搜索、选项、关闭和联动，最长60秒，按实际测量确定。

## 就绪和诊断

保留 unverified 必要证据、happy-path verified:true/OBSERVED_PREPARE_ONLY 必须由真实准备及全字段回读支持，不能仅因生成文件而标记。inspect 只验证配置，不打开浏览器；Agent 自动适配已有证据、重读磁盘再 inspect；有必要缺口才定向探索。所有资产仍在本地，不上传真实业务。READY_FOR_USER_CONFIRMATION 不是 FORM_READY。

新增诊断：NAV_SEARCH_VALUE_MISMATCH、DROPDOWN_ALREADY_OPEN、DROPDOWN_SCOPE_AMBIGUOUS、DROPDOWN_SCOPE_NOT_FOUND、DROPDOWN_SCOPE_LOST、DROPDOWN_SEARCH_NOT_FOUND、DROPDOWN_OPTION_AMBIGUOUS、DROPDOWN_OPTION_NOT_FOUND、DROPDOWN_NOT_CLOSED，以及原 READBACK_MISMATCH、LOGIN_EXPIRED。动态诊断 step 包含控件逻辑 ID 与 open/scope/search/option/close 阶段，不输出真实参数。保留旧报告字段及模型调用0；实际浏览器协议依安装版本验证。原生 focus/press、get count、snapshot -s 参考 https://agent-browser.dev/commands（具体内网版本待验证）。
