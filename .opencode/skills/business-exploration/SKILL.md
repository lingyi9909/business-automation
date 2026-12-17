---
name: business-exploration
description: 原生 CLI 自主业务探索；V2 知识发现及专项候选优先，兼容 V1 草稿。
---
# 首次探索（默认）
1. 从用户当前对话获取授权测试地址、用户名、密码、固定验证码、业务目标和合成数据要求，缺必要信息才询问。先用 business-run.mjs list 与 business-project.mjs asset-root 检查本地已有系统和业务，区分 V1/候选，不因安装路径变化重新探索；缺少适用证据时仅补充未知环节。自行生成小写字母/数字/连字符的 systemId/businessId（不得含账号或密码），确认现有同系统资产不冲突；无需用户登记 ID、配置文件或 safeButtons。先加载 agent-browser 官方 Skill、business-login；如官方 Skill 不可用，以已安装 CLI 的 help 确认受支持命令，不安装外网工具。
2. 直接使用 Shell 调用 agent-browser 原生 CLI 建立独立 session，打开用户指定测试地址，按 business-login 完成登录；授权测试 HTTPS 首次启动默认 --ignore-https-errors，明确要求正常 CA 验证时省略，HTTP 不加。不得强制经过 business-explore.mjs、business-login.mjs 或人工观察脚本。所有调用复用同一 session；Windows PowerShell 的 ref 和值用单引号包裹，内含单引号写成两个。根据官方 Skill 和当前 CLI 版本确定命令语法；检查失败状态和退出码。
3. 使用 snapshot -i -c、click、fill、select、check、uncheck、get value、is checked、wait 等原生能力识别菜单路径、页面及控件；必要时完整或局部 snapshot，使用截图识别自定义控件（仍通过原生 CLI）。未知语义不猜，菜单、普通输入、无副作用弹窗无需逐次确认。只使用最新 ref，页面变化后重新定位；优先持久语义定位，不把 @eN 保存到资产。关键导航前后、会话恢复、登录失效信号或异常时利用现有快照核对登录状态，不要求用户名读取或身份匹配。登录失效、未知状态或回读失败停止，不重登/重试。
4. 识别字段类型、必填、格式、值域、联动、日期和弹窗；只用合成数据准备表单，禁止自动保存、真实业务提交/审批及未知副作用。稳定无依赖操作一次规划，用原生 batch --bail（根据已安装版本支持的命令参数或 JSON stdin；不把凭证写到临时文件）；检查每项结果。动态联动、导航、弹窗分阶段，明确等待及重新定位。通过 get value、is checked 或其他适用原生读取能力回读，核对预期合成值；匹配才 VERIFIED，不一致 FAILED 并停止，无法验证 UNVERIFIED。不要为每一条稳定操作重新调用模型或重复完整快照。
5. 先执行 node scripts/business-project.mjs asset-root，读取返回 root，所有 v1 草稿文件在该目录下写入（配置 Workspace 时为外部 legacy 目录；未初始化仍为原目录）。V0.3.6-dev.m2 的 v2 资产可结构校验和编译，普通业务不可执行，完整 V2 探索与回写流程仍待 M4。用 node scripts/business-project.mjs scaffold <systemId> <businessId> 自动创建本地资产目录（可在探索后进行）；不需要 config/local，也不需要用户准备模板。若已存在复用并核对系统，避免覆盖已验证知识。按 docs/runtime-contract-v034.md 的现有 JSON 契约填写系统 login-plan/logout-plan 和 LOGIN.md、业务 manifest/business-plan/input-schema/test-cases/SKILL.md/exploration-report.md。仅记录脱敏的页面语义定位、操作阶段、字段与参数引用、验证证据和未覆盖组件；逻辑 credentialRef 为格式占位，不保存实际凭证。专项 Skill 放业务知识，执行配置放可复用动作、等待与回读，不记录命令、真实 URL、实际身份、原始快照或动态 ref。现有格式不能表达的控件/条件记录知识及能力缺口，不伪造。区分 VERIFIED/UNVERIFIED/FAILED；仅真正通过的用例 verified:true。保持 DRAFT。
6. 按需通过 business-logout 退出并关闭专用会话；在失败时停止业务动作，仅允许安全退出/关闭及整理已获得的脱敏证据。执行 validate 及下述 inspect 就绪闭环，汇报资产、实际验证和缺口；CLI/快照/batch/回读次数和耗时仅在能可靠统计时报告，否则 UNKNOWN。禁止发布/安装草稿或正式执行。

## V0.3.5 可执行资产沉淀与就绪闭环
1. 登录：以认证后唯一页面特征和登录页消失为证据，无须识别水印、头像或用户名。验证码请求前后状态与动态名称均按实际证据记录。
2. 导航：逐段记录来源页、搜索框 role/name、固定关键词、实际 focus + press Enter、搜索结果异步等待、heading/普通可交互控件及目标页特征。仅确认真实可点击控件；nav-fill/nav-press 使用独立相邻阶段和明确搜索上下文，之后 navigate。不要将导航关键词强行纳入业务输入。
3. 下拉：首先判断原生 select 是否实际选择并关闭；自定义固定枚举用 choose；动态或可搜索列表用 dynamic-select。记录展开控件、稳定唯一列表 CSS scope（以原生 get count/is visible/snapshot -s 验证）、搜索控件、选项实际 role/name、精确名称/参数映射、关闭条件、联动等待及实际回读方式。不得通过 JS 或接口绕过。不要把临时 @eN、任意猜测 selector 或所有动态选项强行写成固定枚举。
4. 按当前契约生成/复用本地资产，保留历史备份与证据。执行 node scripts/business-project.mjs validate <systemId> <businessId> 及 node scripts/business-run.mjs inspect <systemId> <businessId>。若 PRECHECK 失败，读取 error/detail 及实际磁盘文件，对照契约一次盘点全部差异；有证据的结构/格式直接修订并保存，不要求用户逐个修改 JSON。修改后重新读取磁盘，确认生效，再 inspect。
5. 缺少必要验证时只定向探索对应能力，先核对用户授权范围，不重复完整探索；无法表达的操作登记能力缺口，停止无效反复修改。未验证的必要操作保留 unverified；本版本明确不要求的身份精确匹配、提交/保存/审批等可将原始事项及原因保留在 deferred 和报告中，不得宣称已验证或清空必要未知事项。只有实际观察过完整准备及回读才能标记 happy-path verified:true/OBSERVED_PREPARE_ONLY。
6. 最终区分：DRAFT（仍有必要知识缺口）、READY_FOR_USER_CONFIRMATION（inspect 通过、待用户确认摘要）、FORM_READY（实际确定性执行并验证成功）。探索结束不能冒充实际运行成功，不自动批准、执行或提交。报告每项缺口、适配文件和最新 inspect 原始结果。

## V0.3.5 作用域与公共组件知识
- 首先验证页面、列表查询区、新增 Drawer、Modal 各自稳定容器与打开/加载标记。无 URL 变化也可以用目标页作用域和真实特征表示导航。给业务页面配置 scope，字段定位仅在该作用域下匹配；同名控件不全页猜测。
- 若 role/name 缺失，使用实际 CLI 验证 id、testid、placeholder、label（表单项 label title）、CSS 或作用域内匿名 role/name。记录主定位及已验证备用定位；歧义立即停止，不猜 first/last/nth、不保存随机运行时 ID 或 @eN。
- Select：实际观察展开、输入框 aria-controls、可见 Portal 及真实可点击选项（例如经实际验证的 .ant-select-item-option[title]，不是虚拟无障碍 option）。动态 ID 仅运行时读取，不入资产。用 get count、is visible、get attr 及局部 snapshot 确认关联。验证搜索、异步加载、内部滚动及选中 title；多选验证集合，清空需有实际可用的组件清除入口。键盘选择必须实际验证 aria-activedescendant 精确关联与 Enter 后回读，不允许盲按方向键。
- 日期时间：优先验证直接输入和 Enter/Tab 生效；只读 Ant 5 面板记录实际作用域、年月导航、日期 title、时分秒 data-type/data-value 与内部确认，再验证关闭及 value。不能将输入暂态或面板出现当成功。范围控件记录两端定位和实际起止回读。特殊格式、日期时间范围面板及本地化日历以能力矩阵为准，未知保留缺口。
- 所有配置均需落盘、重读并 inspect；已有知识只做局部补充，不重新完整探索，不把测试应用配置直接复制为真实业务知识。见 docs/runtime-contract-v034.md 与 docs/opencode-v035.md。

## R44—R47 增量探索
- 先观察实际组件的进入、退出动画及 DOM 保留行为，验证 stable readyScope；Modal/Drawer 明确开关及目标页；关闭状态以隐藏/消失为证据，不能仅看存在性。
- page.scope 与字段 scope 分层相对组合，匿名 role/name 继承有效 scope；fallback 同一作用域，不重复写入页面前缀，不用兄弟组合器逃逸。不可见辅助 input 仅允许验证关联属性，不能用于写操作。
- 优先使用实际 aria-controls；日期面板无关联属性时，验证目标字段活动状态 + 唯一新打开的浮层，配置 ownerCss。多个可见、外来浮层或归属不明保留缺口，不能猜。测试禁用日期时间、遮挡及闭合情况。
- 虚拟列表 scrollStep 以实际可视高度及连续渲染观察为准，复用已验证策略、保持有限滚动及最终回读。reidentify:true 只用于已观察到需要重新捕获的阶段。实际执行代码及配置仍须保存重读并 inspect。

## R49 定向探索
Select 优先使用已经实际验证的可视选项 click；键盘必须先确认目标控件与 Portal 归属、活动选项准确，再 focus + Enter。若 Enter 后 Drawer 消失，立即停止剩余字段操作，不全局搜索同名控件、不盲目重新打开。只在用户授权的独立补充探索中验证重新打开、重填及所有字段最终回读；若 click 策略实际有效，局部适配 dynamic.strategy 为已验证 click 路径（删除 keyboard），其他资产不改。探索/接管业务成功不等于确定性成功，按 business-execution 的模式报告规范记录。
