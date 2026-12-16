---
name: business-login
description: V0.3.6-dev.m2 对话输入测试凭证，直接使用原生 CLI 识别登录及沉淀系统级知识。
---
# 自主登录
用户直接在 OpenCode 对话提供测试地址、用户名、密码和固定验证码；不要要求本地配置、凭证引用或白名单。使用现有私有模型与专用测试账号；凭证可能出现在 OpenCode 对话及工具历史、CLI 参数或本机日志，勿主动另存或回显。先运行 node scripts/business-project.mjs asset-root，读取实际 V1 根目录下 systems/<systemId>/LOGIN.md、login-plan.json；有同系统知识优先参考，但每次以真实页面为准。

1. 使用独立命名会话，授权测试 HTTPS 默认首次使用 agent-browser --session <session> --headed --ignore-https-errors open '<测试地址>'；用户明确要求可信 CA 验证时省略 --ignore-https-errors。HTTP 保持 agent-browser --session <session> --headed open '<测试地址>'。先确认已安装 CLI help 支持参数；后续全部使用相同 session，不重新启动浏览器。不得修改系统或全局 Chrome 证书配置。遇到证书校验错误明确报告 HTTPS_CERTIFICATE_ERROR，不把错误页面当登录页。Windows PowerShell 的 ref、地址、值使用安全单引号字面量（内含单引号写成两个），避免变量或命令展开；不把实际凭证写进脚本或文件。新任务使用新独立会话，不复用不明登录会话。
2. 通过 agent-browser --session <session> snapshot -i -c 识别用户名、密码、获取验证码、验证码输入及登录控件；必要时完整或局部 snapshot。只用当次页面真实 ref 或可靠定位。将用户名、密码填入各自控件；稳定输入可按官方 Skill 使用 native batch。
3. 点击获取验证码一次，观察点击前后实际变化：例如成功通知、验证码输入从不可用变为可用、获取按钮禁用并进入明确倒计时、验证码区域实际刷新。根据真实业务语义判断这些变化是否能证明本次初始化成功；不得仅因时间过去、任意新元素或固定验证码就认定成功。明确失败、错误、超时或冲突优先停止；无预设固定成功提示词、无需匹配辅助程序的正则。若仍无法判断，停止并报告缺口，不猜测。
4. 确认获取完成后输入用户本次给定的固定验证码，核对页面无失败信号，再点击登录一次。等待实际页面稳定，检查登录页是否消失、认证后的已验证页面特征；不能把一次 click 成功当登录成功。登录失败、会话失效或未知结果停止，不盲目重试。
5. 成功后进入目标业务。探索过程中保留脱敏的登录页面特征、语义定位、验证码状态变化证据、等待条件、登录成功/失败、会话失效标记。业务结束后将可复用知识写入系统级 LOGIN.md 与 login-plan.json DRAFT；不能包含实际凭证、真实账号身份、地址、原始快照、临时 ref 或命令。按 docs/runtime-contract-v032.md 如实填写。identity/expectedIdentity 已不再要求，不能因水印或用户名不可读阻塞；历史 identity 仅为兼容知识。动态验证码按钮可使用已验证 namePattern 加实际状态条件。现有 JSON 格式能表达的标记如实填写；无法表达的动态条件写入 LOGIN.md，并将 JSON 对应项保持 null/UNVERIFIED，不能伪造静态就绪标记。逻辑 credentialRef 使用脚手架默认占位，不注册凭证。已有系统知识可供多个业务复用。

## M2 独立认证
V2 可单独 inspect-auth/verify-login/logout-auth（见 docs/opencode-v036-m2.md），仅在实际内网探索证据、精确修订及用户确认摘要满足时调用。普通密码、固定验证码与主动获取验证码是三种独立模式，不要求身份水印。尚无证据时只能进行获授权的原生局部探索，不自行伪造 proof。V1 资产仍走原流程。
