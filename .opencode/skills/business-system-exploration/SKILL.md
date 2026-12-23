---
name: business-system-exploration
description: 使用 Playwright CLI 探索授权测试系统并复用公共认证、导航、页面、组件知识。
---
# 系统级 Playwright CLI 探索

先加载 `playwright-cli` 官方 Skill，仅使用 Playwright CLI 操作浏览器；登录/退出复用 `business-login` / `business-logout`。所有资产使用 Playwright 原生定位器（`getByRole`、`getByLabel`、`getByTestId`、`getByText`、稳定 CSS、`frame`），不写入快照临时引用。复用 `business-lite discover` 返回的公共知识，只补充未知环节；区分列表、Drawer、Modal、Portal 与 iframe 作用域，不在全页猜测同名控件。只准备测试表单，不保存、提交、审批；凭证仅来自本次对话，不写入资产或报告。
