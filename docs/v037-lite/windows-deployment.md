# Windows 内网部署与使用说明（V0.3.7-lite）

## 1. 适用范围

仅用于用户授权的内网测试系统；使用已有私有模型与已批准的 agent-browser 原生 CLI。
测试地址、账号、密码、验证码只在本次会话 stdin 传入，不写入文件、报告、Skill、Git 或命令行参数。
终点是 FORM_READY（测试表单准备与回读），不保存、提交、审批、支付或进入生产系统。

## 2. 前置条件

- Node.js >= 22.16.0（含 24.x），已批准版本。
- 已批准的 agent-browser 原生 CLI（本轮不更换，不引入 Playwright）。
- 离线 npm 缓存（含 typescript 5.8.3、@types/node 22.19.7、undici-types 6.21.0）用于构建；离线运行 dist 不需要 npm 依赖。
- 内网授权测试系统地址、专用测试账号、固定验证码。

## 3. 离线安装与构建

```powershell
node --version
npm ci --offline --cache C:\approved-npm-cache --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run verify-build
npm run build
npm test
```

离线模拟运行（无需 agent-browser）：

```powershell
node dist/cli.js validate-config examples/pilot-business/config.json
node dist/cli.js demo
node --test tests/*.test.mjs
```

轻量运行脚本是 `.mjs`，直接 `node scripts/...` 执行，不依赖 dist 编译。

## 4. 初始化 Workspace

```powershell
node scripts/business-project.mjs workspace init
node scripts/business-lite.mjs version
node scripts/business-project.mjs knowledge init-system <systemId>
```

Workspace 默认位于 `%LOCALAPPDATA%\BusinessAutomation\workspace`，真实知识与报告只留内网，不提交 Git。

## 5. 首次探索（新业务）

1. 在 OpenCode 中使用 `/business-automate`，只提供：业务名、操作需求、测试数据、本次登录信息。
2. Agent 用 agent-browser 原生 CLI 探索授权测试系统，按 V2 契约生成候选资产，并保存到 Workspace。
3. 生成 selection 文件（精确 contentRef 数组）与请求 JSON（stdin）：

```powershell
@'
{"environment":"test","address":"https://test.example.internal/...","credentials":{"username":"...","password":"...","captcha":"1234"},"businessData":{"name":"Synthetic-1"}}
'@ | node scripts/business-lite.mjs activate <systemId> <businessId> <selection.json>
```

返回 `KNOWLEDGE_ACTIVATED` 即自动生效；无需确认摘要、封存证据或 promote。
返回 `STOPPED` 说明确定性验证未通过，原知识保持不变，按诊断局部修正后重试（见第 7 节）。

## 6. 日常执行

```powershell
@'...同样的请求 JSON...'@ | node scripts/business-lite.mjs run <systemId> <businessId>
```

正常路径程序内部模型调用为 0，不生成证据/Manifest/proof，不进入 Agent 探索。
成功后展示脱敏 FORM_READY 结果并保留浏览器会话供检查；不点击提交。
`node scripts/business-lite.mjs inspect <systemId> <businessId>` 可查看字段与阶段摘要（可选）。

Windows PowerShell 传参注意：用 `@' ... '@` 单行/多行 here-string 管道，避免把凭证拼进 argv、临时文件或日志。

## 7. 局部修正

```powershell
node scripts/business-lite.mjs diagnose <systemId> <reportRef>
node scripts/business-lite.mjs impact <systemId> <selectionFile>
```

Agent 只到失败页面/字段/组件局部探索，生成新 revision 并 `knowledge put`；对受影响业务分别 `activate`。
共享知识只切换已验证成功的业务；其他业务保持旧版本并标记待验证，下次执行自动复验，不需要联合审批。

## 8. 备份恢复

```powershell
node scripts/business-project.mjs knowledge workspace backup <backupDir>
node scripts/business-project.mjs knowledge workspace restore <backupDir>
```

轻量索引 `lite.json`、catalog、报告与所有 revision 一并备份。

## 9. 旧路径兼容

M4 的 `/business-explore`、`/business-execute`、`business-knowledge-*` 命令与证据/摘要/promote 流程保留不变。
只有当业务在 `lite.json` 中有生效闭包时，`business-run.mjs inspect/run` 才自动走轻量路径；否则沿用 M4 稳定候选流程。
用户明确要求旧流程时可加载 business-v2-exploration / business-knowledge-management 等 Skill。

## 10. 安全边界

- 禁止 JS 注入、eval、CDP、Playwright/Puppeteer/Selenium、隐藏业务 API。
- 禁止业务保存、提交、审批、删除、支付；未知副作用停止。
- 登录失败、会话失效、回读不一致或结果无法判断时停止，不盲目重试。
- 对话、模型服务、工具调用与系统日志可能留存凭证，不承诺绝对无留痕；使用专用测试账号并按公司规则处理会话。
