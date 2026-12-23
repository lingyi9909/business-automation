# Business Automation V0.3.8-playwright 研发交付报告

## 1. 分支与版本
- 仓库：`lingyi9909/business-automation`
- 基线分支：`experiment/knowledge-lifecycle-lite` @ `98bc5b66348c3eda09f5b9e38d4a451baf4b3622`
- 研发分支：`feature/playwright-runtime-v038`
- 版本：`0.3.8-playwright`
- 固定依赖：`playwright@1.66.1`、`playwright-core@1.66.1`、`@playwright/cli@0.1.27`（`package.json` overrides + `package-lock.json` 锁定，无运行时 latest 下载）

## 2. 架构保留与改造
见 `architecture.md`。核心变化是日常确定性执行器从 agent-browser CLI 子进程切换为 Playwright Library 直调（`scripts/playwright-runtime.mjs`），单次任务统一 Browser/Context/Page 生命周期；OpenCode 入口 `/business-automate`、V2 知识分层、首次探索与日常执行分离、验证即生效、局部自愈与 R71/R72/R73 语义全部保留。未建设双执行引擎，失败不隐式回退 agent-browser。

## 3. T01 基础技术验证
`npm run preflight` 在 macOS 本地通过：
- Node 22.23.4（满足 Windows 内网 >=22.16.0 要求）、本机 Chrome 159.0.8154.59；
- 自签名 HTTPS 访问、Library 直接调用（391ms）、CLI 会话快照/点击/输入/键盘（2107ms）全部通过；
- CLI 守护进程清除代理环境变量，避免内网地址被开发机代理劫持。

## 4. T02/T03 探索层与知识定位器
- 新增 `.opencode/skills/playwright-cli/SKILL.md` 官方 CLI 规范；更新 `business-lite/SKILL.md`、`business-automate.md`、`business-browser.md`。
- `.playwright/cli.config.json` 固定 Chrome/headless/ignoreHTTPSErrors/沙箱参数。
- 定位器使用 Playwright 原生 API，禁止快照临时 `e1/e2` 引用入知识；旧资产迁移见 `knowledge-migration.md`。

## 5. T04 确定性执行器与 T05 复杂控件
- `playwright-runtime.mjs` 零 CLI 子进程、零模型调用；`metrics.cliCalls=0`、`metrics.cliSubprocessCalls=0`、`modelCallsFromProgram=0`。
- 覆盖精确标记输入、异步搜索下拉框、高亮项校验（`active-exact`/`unique-exact-active-owner`）、虚拟列表滚动与遮罩回退、多选标签清除与集合回读、日期/日期区间面板、原生 `<select>` `selectOption`、布尔 `check/uncheck`、动态表格行作用域与主键行定位、iframe 作用域、联动观察与最终回读验证。
- 不使用强制点击、DOM 篡改或固定 sleep 堆积；所有等待依赖 Playwright 自动等待或有界业务状态收敛。

## 6. T06 生命周期与 T07 使用体验
- `business-knowledge-lite.mjs` 的 `activate`/`run` 切换至 `runBusinessPlaywright` 与 `checkPlaywrightSuccess`；`version` 返回 `0.3.8-playwright`。
- 首次探索生成知识 → 确定性验证 → 自动生效；日常执行零模型；失败经 `diagnose` 精确分类后局部探索与最小修正，共享知识逐业务生效与下次自动复验。

## 7. 测试、构建与专项基准
- 全量回归：`npm test` 521 项，380 通过、0 失败、141 条件跳过（Windows 专用/条件用例）。
- 类型检查与构建：`npm run typecheck`、`npm run build` 均通过。
- 本地合成应用专项与性能基准：见 `benchmark-local.md` / `benchmark-local.json`（M3 合成应用，自签名 HTTPS，本机 Chrome，每业务 20 次不同数据，首次执行成功率 100%）。
- **新旧引擎性能对比**：采用上轮 V0.3.7-lite 在同机同应用采集的 `agent-browser@0.45.1` 真实基线，形成 macOS 同机参考对比，见 `performance-comparison.md`。**未达成 30% 中位耗时下降目标**（A P50 17,926ms → 20,473ms，B P50 25,469ms → 26,699ms）；收益集中在 CLI 子进程 2,276/2,923 → 0、浏览器调用量下降约 60% 与复杂控件稳定性。Windows 内网仍须按第六节重采基线并压缩最终回读等阶段耗时。
- **真实 OpenCode Agent 闭环**：见 `agent-acceptance.md`。第七节 4–7 步（失败复现 → 精确诊断 → Playwright CLI 局部探索 → 最小知识修订 → `activate` 自动生效 → 复跑 → B 不受影响）已在 macOS 真实 Agent 达成；第七节 1–3 步（从空白 Workspace 完整自主探索复杂业务 A/B 并覆盖重点控件）两次真实尝试均未收敛，如实标注未达成。

## 8. Windows 离线交付包
- 构建命令：`npm run offline:pack` → `release/v038-offline/`（约 20MB）。
- 包含核心程序、编译产物、固定版本 `playwright`/`playwright-core`/`@playwright/cli`、官方与业务 Skill、OpenCode 命令配置、`.playwright/cli.config.json`、环境检查脚本 `scripts/windows-v038-check.mjs`、启动脚本 `scripts/windows-v038-start.cmd`、使用说明与报告。
- 离线包内检查结果：`V038_OFFLINE_INCOMPLETE`（仅因 macOS 开发机无 Windows Chrome 路径）；其余 Node 版本、固定依赖版本、CLI 配置、Skill、入口与执行器全部通过。
- 部署步骤：复制整包到 Windows 内网 → 确认 Node >=22.16.0 与内网 Chrome（或设 `CHROME_PATH`）→ 运行 `scripts\windows-v038-start.cmd version` → OpenCode 使用 `/business-automate`。无需访问 GitHub、npm 或外网模型 API，不下载浏览器。

## 9. 已解决问题、实际限制与待验证事项
### 已解决
- Playwright CLI 与 Library 版本漂移：通过全局 overrides 与重建锁文件固定为 1.66.1。
- 自签名 HTTPS 与代理劫持：CLI 配置 + 清除代理环境变量。
- AntD 弹层入场动画误判、Portal 归属校验、精确标记槽位解析、虚拟列表 a11y 高亮项读取、多选标签弹层复用、日期区间面板、动态行作用域、布尔 false 取消勾选、被动标记轮询耗时等具体实现问题。
- 优化后 M3 业务 A 单程耗时由初始 63s 降至约 20.7s，业务 B 约 26.9s（本地合成应用，非 Windows 内网结论）。

### 实际限制
- 真实 OpenCode Agent 在 macOS 上完成了局部修复闭环，但**完整自主探索复杂业务 A/B 未达成**；内网私有模型 + 真实业务 A/B 的闭环验收未执行。
- 新旧引擎性能对比仅有 macOS 同机参考基线（agent-browser 0.45.1，3 次样本），未达成 30% 中位耗时下降目标；Windows 内网同机基线未采集。
- 离线包未做真实 Windows 内网运行验证。

### 待验证（Windows 内网）
1. Windows 内网 Chrome、Node 22.x、固定 Playwright 版本的离线启动与 T01 全项。
2. 真实 OpenCode Agent + 私有模型从空白 Workspace 自主探索业务 A/B、跨业务公共知识复用、可控定位变化后的诊断与局部修复闭环（本机仅完成局部修复段）。
3. agent-browser 基线与 Playwright 的同机同数据性能对比（首次探索耗时/模型调用、确定性执行均值/P50/P95、CLI 子进程数、首次成功率、错误类型与重试次数），并针对最终回读等阶段继续优化。
4. 控件专项 20 次与完整业务 A/B 各 10 次的内网正式验收。

> 本报告不将 macOS 本地合成应用结果冒充 Windows 内网验收结果；不上传真实内网业务数据、凭证、页面快照或运行资产。
