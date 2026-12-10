# Business Automation V0.2.2
项目仅面向授权测试系统，不修改 Code-Harness、全局 OpenCode 配置或模型配置。T15：agent-browser 是唯一自动化浏览器操作通道；禁止 JS 注入、eval、CDP、Playwright/Puppeteer/Selenium、隐藏 API 或旁路。使用已有私有模型。

- /business-explore：Agent 主动探索，按需加载公共 Skill，用户一次确认测试系统、业务、合成数据及无持久副作用范围。允许登录、退出、菜单、字段、联动、已授权无副作用弹窗，普通操作不逐次确认。只允许 node scripts/business-explore.mjs 和 business-project.mjs 的 scaffold/validate/status；禁止直接任意 shell、修改程序及配置。
- /business-execute：继续返回 EXECUTE_MODE_DISABLED，禁止业务提交、审批、保存、正式执行及发布；不得用 Agent 逐步模拟。
- 真实凭证仅本地配置，由辅助程序使用；禁止模型读取 config/local、reports、真实账号/密码/验证码、原始页面或业务值，不传原始 CLI 输出。可访问名称仍可能敏感，只探索合成测试数据，无法脱敏立即停止。
- 草稿仅写 business-assets/local，禁止提交 Git 或安装专项 Skill；保留 DRAFT。验证仅为结构校验，不等于批准。使用 VERIFIED/UNVERIFIED/FAILED 记录实际证据。
- 必须先获取验证码并验证初始化，再填验证码、登录一次、核对身份。定位歧义、未知登录或副作用、错误、域外、超时停止，不重试或绕过。已授权按钮名单不是业务提交授权。
- 权限是项目级辅助约束，并非 OS 沙箱。V0.2.1 历史权限专项不作为本轮阻塞项；若入口无法运行，记录实际错误，不修改全局设置或放行任意 shell。
