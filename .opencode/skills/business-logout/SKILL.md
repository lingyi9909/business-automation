---
name: business-logout
description: V0.2.2 测试会话退出及系统级草稿沉淀。
---
# 主动退出
PowerShell 所有 ref 必须用单引号包裹，例如 '@e1'。使用 observe 获取最新 refs，识别明确退出/注销控件。运行 node scripts/business-explore.mjs logout <systemId> <session> <退出ref>。程序验证当前身份后点击一次；若出现明确退出确认框且按钮已在本地 safeButtons 预授权，运行 logout-confirm <systemId> <session> <确认ref> 一次。未知/可能是业务提交确认时停止。待登录页恢复后运行 logout-verify <systemId> <session>，只有身份消失且登录页标记恢复才成功；record-logout <systemId> <session> <businessId> 自动记录退出资产。最后 close <systemId> <session> 关闭专用浏览器，close 不等同退出验证。失败不重试，不切换审批账号。
