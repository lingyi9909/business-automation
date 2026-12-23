---
name: playwright-cli
description: V0.3.8-playwright 官方 Playwright CLI 使用规范；指导自主页面感知、探索与真实交互，固定离线版本。
---
# Playwright CLI（官方 Skill，离线固定版本）

本 Skill 指导 Agent 使用 Playwright 官方 CLI 做**自主页面探索**；日常确定性执行必须使用 Playwright Library（`scripts/playwright-runtime.mjs`），不得把 CLI 命令堆积到生产执行路径。

## 固定版本与离线约束
- `@playwright/cli` 固定 `0.1.27`，`playwright` / `playwright-core` 固定 `1.66.1`，见 `package.json` 与 `package-lock.json`。
- 仅使用离线包内依赖与内网已有 Chrome；Chrome 路径统一口径为 `BA_CHROME_PATH` / `CHROME_PATH` 优先，否则 `channel: "chrome"`（与 `scripts/playwright-runtime.mjs` 及 `scripts/windows-v038-check.mjs` 一致）；禁止运行时下载浏览器或 `latest` 包。
- 项目根目录 `.playwright/cli.config.json` 已固定 `channel=chrome`、`headless=true`、`ignoreHTTPSErrors=true`、`--no-sandbox`、`--disable-dev-shm-usage`、`--no-proxy-server`。
- 调用方式：`node node_modules/@playwright/cli/playwright-cli.js -s=<session> <command>`。
- CLI 守护进程不得继承开发机 `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY`，否则内网或 `127.0.0.1` 地址会被代理劫持；`scripts/playwright-preflight.mjs` 已按此约束执行。

## 会话与页面感知
1. 每个探索任务使用独立命名 session：`-s=ba-explore-<id>`；结束后 `close` 释放浏览器进程。
2. `open <url>` 打开授权测试地址；`goto <url>` 在既有会话内跳转；`snapshot` 获取页面可访问性树与临时引用 `[ref=eN]`。
3. 快照引用 `e1/e2` **仅对当次页面有效**，只能用于即时点击/输入，严禁写入业务知识资产。
4. 复杂页面使用 `snapshot <ref>` 或 `snapshot --depth=N` 缩小范围；`find <text>` / `find --regex <pattern>` 定位节点。
5. 使用 `click`、`fill`、`type <text> --submit`、`select`、`check`、`uncheck`、`press <key>`、`hover`、`drag` 做真实页面交互；点击不等于成功，必须回读选中值或联动结果。
6. 下拉框：原生 `<select>` 用 `select`；Ant Design 等自定义下拉框按真实结构用 `fill`/`type` + 等待搜索结果 + `Enter` 或点选候选项，并回读 `.ant-select-selection-item`。
7. 弹窗、抽屉、iframe、动态表格行：先确认作用域唯一，再在容器内定位；不通过隐藏 DOM、强制点击、JS 注入或篡改状态绕过真实交互。

## 禁止事项
- 不读取测试应用源码、隐藏 API 或预置业务知识代替真实页面探索。
- 不使用 `eval`、CDP、Playwright 以外的浏览器框架。
- 不保存、提交、审批任何业务持久化操作；终点始终为 FORM_READY。
- 不把测试凭证、真实 URL、页面快照或业务资产上传到外网。
- 不在日常确定性执行中调用本 CLI；确定性执行由 `scripts/playwright-runtime.mjs` 直接调用 Playwright Library。
