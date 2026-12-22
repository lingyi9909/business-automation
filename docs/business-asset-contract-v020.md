# V0.2.1 第一批资产及会话契约（草稿，不可执行）

## 资产层级与状态
系统级 `system.json`、`login-plan.json`、`logout-plan.json` 由多个业务共用；业务级 `manifest.json`、`SKILL.md`、`business-plan.json`、`input-schema.json`、`exploration-report.md`、`test-cases.json` 独立维护。逻辑标识由小写字母、数字、连字符组成，版本语义化；示例均 DRAFT。真实草稿留在 `business-assets/local/`，不在 Skill 搜索目录；不配置 `skills` 指向它。使用独立审查发布链：DRAFT（Agent）→ TESTED（测试人员实际证据）→ APPROVED（业务、安全及技术授权）→ RELEASED（独立发布者验证不可变摘要/权限）。本批程序只生成/检查 DRAFT，拒绝其他状态，不能批准或发布；校验仅为结构预检，不证明无凭证、不证明配置可执行、无持久副作用或业务正确性。第二批实施严格完整 schema 与可信发布；第一批不创建凭证读取通道。

## 系统与身份
系统登记由 `systemId/environment/originRef/credentialRef` 绑定；`originRef` 指向未来独立批准的测试地址，禁止由模型随意指定 URL；`credentialRef` 只引用批准机制，不含真实账号、密码或固定验证码。运行绑定 `{taskId,systemId,environment,userRef,sessionId,assetVersion}`；所有标识由可信任务层确认，不从页面猜测，使用独立随机命名会话。当前状态分类：`UNAUTHENTICATED`, `AUTHENTICATED_MATCH`, `AUTHENTICATED_MISMATCH`, `EXPIRED`, `LOGIN_FAILED`, `CAPTCHA_NOT_READY`, `UNKNOWN`；只有明确匹配任务身份才能复用。未知、过期、不匹配必须停止，不自动尝试另一个账号。结果仅保留脱敏 `userRef`、状态、阶段及诊断，不保留实际身份和凭证。任务间会话不共享；切换账号须先验证退出并由可信层重新绑定。第一批只有契约及操作者观察，不声称会话隔离或身份判断程序已经实现。

登录模板固定 `CHECK_SESSION_AND_IDENTITY` → 页面及唯一字段校验 → 用户名/密码引用 → `CLICK_CAPTCHA_REQUEST_ONCE` → `VERIFY_CAPTCHA_INITIALIZED` → 验证码引用 → `CLICK_LOGIN_ONCE` → 登录结果 → 目标身份验证。验证码不可直接跳过获取按钮，超时/未知结果不重试。页面特征、成功/失败/过期、验证码初始化证据及身份定位由真实探索补全；null/空数组表示未观察。退出模板校验身份、点击退出一次、可选确认、等待及验证已退出。后续登录凭证不进入模型、日志或报告，具体本地安全传递方案和 CLI 参数暴露风险须另审。

## 业务计划草稿格式
页面 `pages[]`：`{id,pageRef,features:[{role,name},{role,name}],locators:{field:{role,name}},unverified:[]}`，用逻辑页面引用而非真实地址；特征、名称必须先脱敏、不能包含真实值。阶段 `stages[]`：`{id,page,dependsOn:[],mode:"batch"|"single",actions:[{kind,target,parameter}],waitState:{target,expected,timeoutMs},timeoutMs,reads:[{target,parameter}],reidentify:true}`。只允许候选 action kind `navigate/fill/select/check/uncheck/observe/wait/read`；这些是逻辑意图，不是 argv。菜单导航只记录明确无副作用的菜单意图，禁止任何保存、提交、审批或任意 click；后续真正映射必须单独审核。联动及结构变化重新快照，未知/重复定位停止。等待及最终回读必须明确实际值与原参数比对；两轮不代表原子一致性。输入 `fields[]`：`{id,type,required,constraints,missingPolicy}`；只记录约束，不记真实字段值。测试用例 `cases[]`：`{id,expected,verified:false}`；用合成值，未实测保持 false。当前结构预检检查固定头信息、禁止键、定位对象、页面/字段/阶段/用例唯一 ID、阶段依赖的前序引用、页面/字段/定位/回读/等待引用、动作白名单及基础字段形状。`page` 和阶段 `pageRef` 引用 pages[].id，系统及页面登记的 pageRef 是逻辑页面引用。未探索可写 null 或 UNVERIFIED，非空引用必须存在；结构通过不是完整语义校验。真实地址、凭证、数据、原始快照不得进入 Git；任何自由文本仍需人工脱敏检查。

## 探索交接
操作者创建专用隔离会话并通过已有原生 CLI 或人工导航/登录，只访问授权测试页，不提交数据。只读观察工具验证前后精确 URL、返回角色/名称及出现次数；不是原子快照、也不证明会话所有权或无敏感信息。角色名称仍可能敏感，操作者须先审查报告并只向模型提供脱敏必要信息。Agent 生成本地 DRAFT，待独立审核后以真实结构和脱敏证据驱动第二批；不要直接复制到生产执行目录。

## R25–R28 定向补充
`locators.username/password/captcha` 等仅允许 `{role,name}` 或 null/UNVERIFIED，禁止 `value`、明文凭证、任意扩展属性；逻辑 `credentialRef` 仅允许标识符，不能证明其不含真实账号。只检查已知形状、禁止键和有限疑似敏感文本；不能检测任意字符串、隐蔽编码、名称内真实值。所有草稿仍需人工审查。JSON manifest 及各 JSON 组件的 DRAFT 头信息才是结构状态依据，且本地可编辑元数据从来不是可信发布证据。Markdown 要求固定草稿头，拒绝明显冲突状态；正文不授予权限。没有批准或发布实现。禁止读取 reports/ 原始观察，操作员依 [R28 交接规范](exploration-handoff-v021.md) 仅交付人工脱敏必要结构。
