> V0.3.0 已新增专用 FORM_READY 确定性入口；首次探索仍按本指南，日常测试表单准备参见 [V0.3.0](opencode-v030.md)。本指南中的日常执行禁用描述仅指旧版本/正式业务执行。

# V0.2.3 简化智能探索使用指南

## 启动
适用已安装 Windows Node 24、OpenCode V2、agent-browser、Chrome 和企业私有模型的环境。无新增运行依赖、数据库或部署配置。优先使用已安装的 agent-browser 官方 Skill；未发现时按本地 CLI help 确定支持的语法，不要求联网安装。

1. 解压至工作目录，双击 run-windows-opencode.cmd（或在根目录运行 opencode）。
2. 选择已有企业私有模型，默认 Agent 为 business-browser。输入 /business-explore。
3. 在当前内网对话中描述以下信息（这里只是占位示例，不要把真实凭证发到外网）：

    测试系统地址：<授权测试 URL>
    用户名：<专用测试账号>
    密码：<本次测试密码>
    固定验证码：<本次固定验证码>
    业务目标：进入指定业务页面，使用合成数据完成表单准备及字段回读，不提交、不审批。

已经给出的信息不重复询问。系统和业务逻辑 ID 由 Agent 根据目标生成，不要求用户登记。无需创建 config/local/systems/system-a.json，不要求 safeButtons、credentialRef 或人工复制快照。

## 默认工作过程
- 原生 Shell 直接调用 agent-browser，使用独立命名 session，按页面实际状态完成登录、菜单、字段、日期、下拉、联动、弹窗、回读和退出。只使用已授权的测试地址。普通操作无需逐次确认；禁止持久业务保存、提交、审批及未知副作用。
- 登录必须点击获取验证码一次。基于实际前后状态判断获取是否完成；例如成功通知、明确按钮倒计时、验证码输入启用、验证码区域刷新等与该请求关联的证据。不要求固定成功提示文字；任意新元素、固定等待或固定验证码不是成功证据，失败或未知停止。
- 稳定字段优先 native batch --bail；动态操作分阶段重新定位。检查 CLI 退出码及各子操作结果，实际回读一致才标 VERIFIED；不一致停止后续业务动作，不盲目重试。关键导航、恢复及失效信号时重新核对登录状态和可观察身份，不每字段重复查询。此模式由模型遵守停止规则，不是旧程序强制会话门禁。
- 复用官方 Skill 的实际命令语法，例如 agent-browser --session <session> snapshot -i -c；PowerShell ref 和值用单引号包裹。T15：禁止 JS/eval/CDP/Playwright/Selenium 等旁路。
- 系统及业务草稿由 Agent 自动 scaffold、编辑、validate。用户不需要预先创建目录。记录脱敏的语义定位、流程及验证结果，不保存临时 ref、原始快照、实际身份、真实地址或凭证。

## 输出资产
系统目录 business-assets/local/systems/<systemId>/：system.json、login-plan.json、logout-plan.json、LOGIN.md。LOGIN.md 记录共享的登录/退出知识、验证码前后状态、语义定位和动态等待证据；现有 JSON 无法表达的条件保留 null/UNVERIFIED，并在 LOGIN.md 如实记录，不伪造可供旧程序复用的静态标记。credentialRef 为已有格式的逻辑占位，不登记或保存凭证。历史系统草稿没有 LOGIN.md 仍可使用；Agent 可补充该文档。

业务目录 business-assets/local/businesses/<businessId>/：manifest.json、business-plan.json、input-schema.json、test-cases.json、SKILL.md、exploration-report.md。专项 Skill 记录业务知识，执行配置记录操作阶段、字段映射、等待和回读。仅实际成功的测试 verified:true。所有资产保持 DRAFT，未审核不发布或安装。现有结构校验 node scripts/business-project.mjs validate <systemId> <businessId> 只证明草稿结构；不能证明模型判断、脱敏或执行就绪。缺口记录在报告中。

## 两种模式
默认 /business-explore 由 Agent 直接调用 CLI，不依赖 business-explore.mjs 或 business-login.mjs。V0.2.2 辅助工具原样保留为可选兼容路径；只有显式选用时才需要其旧本地配置/白名单及程序约束。无需为默认模式适配辅助程序。

日常 /business-execute 仍禁用真实业务执行。现有 V0.1.11 确定性执行器、batch 及复杂合成页入口保持不变；后续使用真实探索资产推进配置驱动执行，不能把 DRAFT 直接交给执行器。

## 凭证和权限说明
直接对话提供凭证意味着企业私有模型、OpenCode 对话历史、Shell 工具调用/CLI 参数、系统日志等可能留痕；不保证凭证不进入模型或不被记录。仅使用授权测试账号，不使用生产凭证，不将实际凭证主动写入项目文件、报告、Skill 或 Git，不在最终报告复述。按公司要求处理会话记录。Shell 正常授权，Agent 依项目约定不擅自修改核心代码；项目权限不是 OS 沙箱。普通页面操作无需逐次授权，但未知/持久业务操作仍不执行。项目不新增外围权限或凭证管理框架。

## 验收
仅需检查内网 OpenCode 实际调用 Shell/agent-browser、登录及验证码真实状态判断、菜单/表单回读、生成两级资产、未提交审批以及既有执行器不受影响。真实 Windows、Node24、私有模型和业务页面以试点结果为准；开发模拟与配置测试不能代替内网试点。不重复历史性能测试。
