---
name: business-logout
description: 使用 Playwright CLI 探索授权测试会话退出并记录退出证据契约。
---
# Playwright CLI 退出探索

1. 使用 Playwright CLI 独立命名 session；定位退出控件并点击，仅在观察到明确退出成功特征（登录页恢复或认证特征消失）后认定退出成功；未知弹窗或业务提交确认立即停止。
2. 将退出控件、确认条件与成功特征的 Playwright 原生定位器记录到系统 auth 资产；禁止快照临时引用、凭证或真实账号身份入资产。
3. 探索结束用 CLI `close` 关闭 session。若无明确证据，不得声称退出成功；失败或未知不重试、不切换审批账号。
