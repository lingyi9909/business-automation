---
name: business-login
description: V0.2.2 本地凭证辅助登录与系统级登录草稿。
---
# 主动登录
不要读取 config/local 或询问账号密码验证码。若系统级 DRAFT 已包含实际验证的完整登录、验证码就绪、成功及稳定身份定位，优先使用 known-login <systemId> <session>；不重新探索。用户本地配置由程序读取。PowerShell 所有 ref 必须用单引号包裹，例如 '@e1'，防止 splatting。先从 start/observe 的脱敏 refs 自主识别用户名、密码、获取验证码按钮、验证码输入框、登录按钮。
运行 node scripts/business-explore.mjs login-start <systemId> <session> <用户名ref> <密码ref> <获取验证码ref> <验证码ref> <登录ref>。辅助程序批量填写前两项、重新定位、点击获取验证码一次；只返回结构。必要时 observe，找到点击获取按钮之前不存在、点击之后新出现且具有明确验证码初始化/获取/发送成功语义的独立状态标记（如“验证码已初始化”“验证码发送成功”）。新增普通元素、获取按钮本身、倒计时和未知标记不作为成功证据；存在失败或错误提示立即停止。不能以固定等待或验证码固定代替证据。运行 login-complete <systemId> <session> <就绪标记ref>，程序先校验正向成功语义及无失败证据，本地填验证码后再次检查成功标记和错误，再点击登录一次。CAPTCHA_REQUEST_FAILED、CAPTCHA_NOT_READY、CAPTCHA_STATE_LOST 均停止并记录能力缺口，不重试。等待页面稳定可 observe，确认跳转后运行 login-verify <systemId> <session> [稳定身份控件ref]，程序在本地比对预期身份，只返回匹配结论。若身份名称被脱敏可省略 ref；如有稳定控件，优先提供。身份不符、未知或超时停止，不重试。已登录页可 reuse-login 核验身份。
登录后在业务导航前选择只在认证后出现的非敏感成功标记，运行 record-login <systemId> <session> <businessId> <成功标记ref>，自动写入并校验系统级 login-plan.json，未知稳定身份定位/失败/过期标记保留未验证。系统级资产被同系统多个业务共享，不能自行发布。当前首次探索和 known-login 仅支持新增可见且具有明确成功语义的验证码就绪标记、同 origin 登录，其他登录形态记录缺口。后续可使用已完整验证的计划辅助登录；当前不开放日常执行。
