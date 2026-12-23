---
name: business-login
description: 使用 Playwright CLI 探索并记录授权测试系统登录知识，凭证仅本次会话使用。
---
# Playwright CLI 登录探索

1. 使用 Playwright CLI 独立命名 session 打开用户授权测试地址（配置 `.playwright/cli.config.json` 已固定 `channel=chrome`、`ignoreHTTPSErrors=true`；可信 CA 场景由用户显式声明后关闭）。不修改系统或全局 Chrome 证书配置。
2. 通过 CLI 快照识别用户名、密码、获取验证码、验证码输入、登录控件及登录成功/失败/失效特征；使用稳定 Playwright 定位器写入 auth 资产，禁止 `e1/e2` 临时引用与真实凭证入资产。
3. 先填用户名与密码，再点击获取验证码，依据真实页面特征确认验证码就绪和登录成功；失败或无法判断则停止并报告 `LOGIN_FAILED`，不盲目重试。
4. 登录知识必须通过 `business-lite activate` 的 Playwright Library 确定性执行验证后方可生效。对话和工具日志可能留存凭证，使用专用测试账号。
