# V0.2.1 第一批整改后 OpenCode 项目级集成与内网验收

## 目标及边界
用户提供的 V0.1.11 内网实测：三字段 22.200→8.188秒；十字段54.147→8.891秒；复杂页11阶段、76.732秒、159 CLI、14回读。此为用户报告，非本轮重新实测。第一批只交付 OpenCode 原生入口、公共 Skill、公共登录/退出/会话契约及操作员辅助探索和本地草稿脚手架；不扩大合成页、不改现有执行器。真实自动登录、受控试点执行、凭证解析、权限/发布及第二批适配尚未实现；正式 Execute Mode、真实提交及审批仍关闭。

## 1. 启动与发现验证（独立审核后再执行真实探索）
解压到独立目录，已有 Windows Node 24 / OpenCode / agent-browser / Chrome 直接复用；不安装新工具、无需 npm 依赖。双击 `run-windows-opencode.cmd` 或在项目根目录运行 `opencode`，使用已有私有模型。项目 `opencode.json` 设置 default_agent、共享 permissions 和 tool.use policies，不指定模型/provider/plugin/MCP、额外 Skill 目录或远程配置。不修改全局文件。核对选中 `business-browser`、两个 slash command、四个公共 Skill 与已有官方 agent-browser Skill（如实际 ID 不同，先反馈）。

本批配置依据当前官方 V2 文档（agents / commands / skills / permissions）：https://opencode.ai/docs/agents 、https://opencode.ai/docs/commands 、https://opencode.ai/docs/skills 、https://opencode.ai/docs/permissions 。V2 `permissions` / `shell` / `subagent` 等规则与早期版本不同。当前研发环境无 OpenCode，未实测内网具体 2.x 配置解析和权限顺序；在隔离目录先以 `opencode --version`、实际版本支持的 `opencode debug agents` / `opencode debug config`（或 TUI）核对发现和有效权限。不要公开 debug config（可能含全局敏感配置）。用无敏感数据的测试验证 shell、外部读取及编辑非草稿文件被拒绝，Agent 未被切换或权限覆盖；若不支持，停止，不用 V1 或全开权限替代。项目规则不是 OS 沙箱，操作员仍负责隔离；不得以其他 Agent 绕过。项目 Command 不含参数占位或 shell 块；原生版本可能追加参数并在工具权限之外展开 shell，不能凭静态配置保证拒绝。必须先通过 [R24 内网负例清单](opencode-permission-review-v021.md)。

## 2. 首次探索（操作者协助）
独立审核通过且得到测试授权后，在项目根目录由操作者执行：

```powershell
node scripts/business-project.mjs scaffold system-a business-a
```

先在 TUI 输入无参数 `/business-explore`，再用普通对话提供脱敏的 system-a、business-a、测试业务名称和授权范围。按需加载 business-exploration、business-login、business-logout 以及已安装 agent-browser Skill。Agent 分析目标和页面结构、要求必要观察、完善 DRAFT；不直接派发点击或凭证命令。此阶段操作者使用独立命名会话 `ba-explore-<随机标识>`，按现有已验证 native CLI 或人工操作登录及导航。必须点击获取验证码、确认初始化后再输入固定验证码并核对身份。账号密码及验证码由操作者直接在授权页面输入，不要粘贴给 Agent 或以明文 CLI 记录。只使用隔离测试数据、无保存或自动保存副作用；不确定即停止。不同用户任务各自隔离。第一批暂未自动创建/绑定会话，操作者负责确认当前会话。

双击 `run-windows-explore-observe.cmd`（操作员专用，非 Agent shell），确认授权后输入已有专用会话与当前精确测试 URL（不支持 query/hash 路由）；仅固定原生 `get url`→`snapshot`→`get url`。15秒单命令上限，JSON 格式或页面不符立即失败，不导航、不操作字段。报告在 `reports/observation-*.json`，不包含 URL、原始快照、字段值、ref ID，但可访问名称可能含敏感数据；务必先由操作者审查，脱敏后将必要结构交给 Agent，报告的 modelInputAuthorized=false；禁止 Agent 自动读取 reports/，禁止附件或引用原始报告。按 [交接规范](exploration-handoff-v021.md) 人工整理最小必要结构。工具可能因 CLI 对不存在会话的行为而打开空白会话，URL 不匹配时拒绝；不能证明 daemon 清理或会话所有权。登录页观察须在凭证输入前或清空后；出现真实个人/业务数据则不观察。若已有页面 URL 含 query/hash 或特殊认证流程，反馈限制，不放宽检查。

草稿在 `business-assets/local/systems/system-a/` 及 `business-assets/local/businesses/business-a/`，同系统创建另一个业务时复用系统级资产。人工检查后运行 `node scripts/business-project.mjs validate system-a business-a`。成功只代表 `DRAFT_STRUCTURE_VALID`，不证明准备就绪或安全；没有发布入口。不要将 local、reports、真实地址、凭证、身份或页面结构上传公共 Git。真实结构脱敏后仅通过企业批准通道交接第二批。

## 3. 日常执行（未授权）
`/business-execute` 只说明门禁；本地执行 `node scripts/business-project.mjs execute` 必须返回 `EXECUTE_MODE_DISABLED`、退出码2，不访问真实浏览器。现有 dist/cli execute/resume/verify-release 同样禁用；不要以模型逐步浏览代替。原 run-windows-fixture/quick/performance/extended/complex 合成测试入口保留不变。

## 4. 第一批独立验收
- 核对真实内网 OpenCode 的 Agent/Command/Skill 发现、私有模型复用、有效权限和全局配置不变；禁止 Agent 任意 shell、浏览器旁路、外部读写、修改项目执行程序、授权及发布配置。按需加载，不一次读全项目。
- 使用无敏感数据隔离页验证只读观察、URL 不匹配拒绝、异常停止及操作者脱敏；检查登录模板获取验证码顺序、失败/身份/过期契约（不把契约当真实登录测试）。
- scaffold 同系统两业务、验证 DRAFT、禁止覆盖、状态升级与正式执行拒绝、草稿不自动发现。人工检查输出及权限边界。
- V0.1.11 现有合成执行路径保持不变；第二批才根据真实探索结果确定登录、退出、通用执行器及试点权限。完整12项最终验收尚未通过；不合并主分支、不修改 Code-Harness、不开放真实业务提交审批或 TeamAI。
