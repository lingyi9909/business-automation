---
name: business-logout
description: V0.2.3 直接使用 agent-browser 探索测试会话退出并记录系统资产。
---
# 自主退出
使用相同独立 session 的 agent-browser snapshot 识别认证后页面及明确退出入口，直接 click 对应控件；如果出现语义明确的退出确认弹窗，直接确认一次，无需按钮白名单或逐次确认。未知弹窗、业务提交确认或登录状态异常立即停止。观察登录页恢复、认证特征消失或明确退出成功，不能把 click 或 close 等同退出成功。记录退出控件语义定位、确认与结果证据到系统 logout-plan.json 及 LOGIN.md，不要求用户名匹配，也不记录真实凭证或账号身份。失败或未知不重试、不切换审批账号。最后使用 agent-browser --session <session> close 关闭独立会话。
