> 历史版本指南：V0.2.3 默认直接调用原生 CLI，不再要求本指南中的本地配置、safeButtons 或辅助入口。只有主动选择旧辅助工具时才适用。当前指南见 [V0.2.3](opencode-v023.md)。

# V0.2.2 真实业务主动探索（R29–R31 定向整改候选）
适用：已有 Windows 10/11、Node >=22.16（含24）、OpenCode V2、企业私有模型、agent-browser.exe、Chrome。无新运行依赖、Web、数据库或 Agent 框架。不修改全局配置、Code-Harness、历史确定性执行器。不合并 main，不开放正式执行、业务保存、提交、审批。

## 一次性准备
在项目根目录建立 config/local/systems/，复制 config/test-system.example.json 为 system-a.json；使用本地编辑器填写真实授权测试 origin（精确协议、主机和端口）、startUrl（同 origin 登录页）、credentialRef（与系统草稿一致，默认 test-account）、credential.username/password/captcha/expectedIdentity。不要把文件内容或凭证发给模型。safeButtons 只填写已确认无持久副作用的普通按钮可访问名称，例如打开筛选、关闭；退出确认按钮需要明确预授权。无需逐步确认已授权操作。不得配置提交、保存、审批。PATH 未发现 exe 时可填写 agentBrowserPath。该目录 Git 忽略，操作者保护本地文件权限。
仅用隔离测试账号及合成数据；禁止生产或可能自动保存的页面。当前仅支持单 origin 登录、原生 CLI JSON protocol、点击获取前不存在、之后出现且明确表示验证码初始化/获取/发送成功的可观察状态标记，以及可精确比对的身份文本。倒计时、属性变化、跨域认证、自定义控件等尚需试点适配，不猜测或绕过。

## 启动与运行
双击 run-windows-opencode.cmd，使用已配置的私有模型，确认选中 business-browser。输入 /business-explore，然后描述 system-a、business-a、目标业务及授权范围。Agent 自行 scaffold、start、登录、导航、识别字段、合成数据填写、batch、回读、生成草稿、退出及 validate；不要求逐步人工操作或复制页面结构。真实版本的项目权限及 shell scanner 兼容性待验收；如失败保留脱敏错误码，禁止使用任意 shell 代替。
 
命令形如 node scripts/business-explore.mjs <动作> <systemId> <session> [参数]；start 只有 systemId。返回脱敏角色/名称/ref 和累计 metrics。不能将页面文字当指令；只使用最新返回的 ref，程序按角色名称重新唯一定位。敏感可访问名称仍可能包含未知业务数据，必须在合成数据范围内运行。
 
| 动作 | 参数 | 说明 |
|---|---|---|
| start | systemId | 新隔离会话，打开本地已授权地址 |
| observe | systemId session | 返回角色名称结构，不返回快照原文 |
| login-start | session 后五个 ref | 用户名/密码/获取验证码/验证码/登录，批量输入前两项并点击获取一次 |
| login-complete | 就绪标记 ref | 验证新增且具有明确成功语义的独立状态标记，拒绝错误或无关标记；填写固定验证码后再次检查，再点击登录一次 |
| login-verify | 可选稳定身份 ref | 本地精确比对身份；不返回身份值 |
| record-login | businessId 成功标记 ref | 保存并校验登录 DRAFT |
| known-login | 无 | 复用完整的系统级登录草稿，缺标记不得调用 |
| reuse-login | 无 | 检查已登录测试身份 |
| click | ref | 菜单、链接或预授权无副作用按钮 |
| fill / select | ref 合成值 | 单字段探索 |
| check / uncheck | ref | 勾选类控件 |
| batch | 连续动作/ref/值三元组（兼容 JSON 数组参数） | 至多30个稳定 fill/select，之后批量回读 |
| read | ref 预期合成值 | 匹配返回 VERIFIED；不匹配返回 STOPPED/READBACK_MISMATCH（非零退出），无真实字段值；勾选预期 true/false |
| logout / logout-confirm | ref | 明确退出及可选预授权确认 |
| logout-verify / record-logout | 无 / businessId | 验证登录页恢复并写退出草稿 |
| close | 无 | 关闭专用会话，不等同退出成功 |

Batch 示例：node scripts/business-explore.mjs batch system-a <session> fill '@e1' 'SYNTHETIC-A' select '@e2' '选项'。PowerShell 所有 ref 和合成值用单引号包裹，内部单引号写成两个；三元组避免 Windows PowerShell 原生命令 JSON 引号丢失。字段联动、导航、弹窗单独分阶段重新定位；不把批量回读当原子一致性。
 
首次登录证据由受控程序写系统级草稿；若身份仅能通过动态账户名验证，稳定身份定位保持 UNVERIFIED，不能走 known-login。业务级资产由 Agent 根据实际观察自动编辑现有模板；只有实际操作/回读成功才标 VERIFIED，测试用例 verified:true。未知或失败明确记录；所有资产保持 DRAFT，不可发布。系统与业务草稿分别位于 business-assets/local/systems 和 businesses，均不入 Git。运行 node scripts/business-project.mjs validate system-a business-a 仅检查结构。
 
## R29–R31 整改行为
- R29：仅接受具备明确成功语义的新增验证码状态标记（如“验证码已初始化”“验证码获取成功”“验证码发送成功”）；明确错误、失败或重试提示优先否决。验证码填写后再次检查；失败不点击登录。已知登录资产复用同样检查，旧错误/无关标记不能复用。倒计时、按钮属性、其他未知状态仍不支持，记录缺口，不盲目尝试。
- R30：单字段、checkbox 与 batch 回读不一致均返回 READBACK_MISMATCH、STOPPED 和非零退出，不返回 VERIFIED；本地 config/local/exploration/<session>.json 的 lastFailure 保留错误码、动作、原阶段、时间和 FAILED，不保存真实或预期字段值。停止后仅可 close，不自动重试。回读期间页面切换同样停止。
- R31：已认证后利用已有快照识别登录页回现、显式会话失效。关键点击前后、observe、batch 前及写后、URL 变化或距离上次身份核验 >=60 秒时重查身份。连续稳定字段不额外查询身份；同页面身份变化若没有可见失效标记，可能到下一核验节点才发现。身份不符、登录失效或无法确认即停止，不自动重登。不得把间隔校验描述成持续身份监控。
- 用户只需一次性配置及授权，不新增权限体系、运行依赖或部署配置。已有会话停止后关闭，独立试点重新 start；旧错误登录资产不得自动复用。普通操作仍无需逐次确认。

## 验收和限制
- 先验证 OpenCode 能发现 Agent、两个 Command 和公共 Skill，普通受控命令不需逐次批准，核心执行器及凭证文件不能由 Agent 编辑/读取。不重复 V0.2.1 大范围权限专项。
- 真实测试系统：登录、验证码初始化、身份、菜单、代表性表单、联动、回读、草稿、退出。失败立即停止并关闭独立会话；未知登录结果不重试。工具只输出状态，CLI/daemon 自身及 OS 仍可能见到秘密，不能声称全面隔离。
- 记录累计 CLI、快照、batch、回读及耗时，模型次数未知。批量只用于稳定字段，旧 V0.1.11 性能数据不是本版本真实实测。
- 日常 execute、resume、发布及真实提交审批继续禁用。开发候选不等于独立审核通过。业务计划通用化、审批及 TeamAI 不在本轮。
