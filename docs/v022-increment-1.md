# V0.2.2 开发增量 1（未验收）
基线 45eca4b9b85303b376dd6c86e77f9ec153e46860。仅新增公共登录核心、Windows native CLI 适配候选及测试配置示例。现有 Agent、Command、执行器、版本号和正式执行门禁暂不变，避免把尚未接通的功能标为完成。

## 本地配置
将 config/test-system.example.json 复制至 config/local/systems/system-a.json，本地填写测试 origin、credentialRef、credential 和 expectedIdentity；不要上传、不要交给模型。agentBrowserPath 可选（PATH 未发现时使用真实本机 exe）。配置目录已被 Git 忽略。当前辅助程序只支持已通过人工或后续探索确认的、具备完整登录标记的 DRAFT 登录计划；要求 captchaReady 在点击获取按钮前不存在、点击后出现，success 与 identity 标记及目标身份已知。暂不支持倒计时、按钮属性变化、跨 origin SSO 或首次未知登录标记。

在已有授权独立 ba-explore-... 会话中打开登录页，由操作者运行：
```powershell
node scripts/business-login.mjs system-a ba-explore-12345678
```
仅输出结果、CLI次数、快照次数、Batch次数、耗时、程序模型调用0；错误只输出预定义状态码。秘密字段通过 native batch JSON stdin 传递，工具输出在程序内部处理，不传模型。CLI 自身的日志、daemon/OS 可见性及身份文本协议仍须 Windows 实测；不宣称绝对秘密隔离。失败后不重试，人工检查或关闭独立会话。未实现主动探索入口、退出、自动资产生成、首次登录发现和 Windows 离线包；不得作为 V0.2.2 完整交付。

## 测试
登录核心在开发工具 JS 环境使用模拟 transport 检查 7 个用例通过：正常、定位歧义、验证码预先就绪、域外、验证码等待超时、登录失败、身份不符。测试文件已提交，尚未运行 Node test 全量或真实 Windows/Chrome/agent-browser/OpenCode；历史代码未修改。
