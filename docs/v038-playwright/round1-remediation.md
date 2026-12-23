# V0.3.8-playwright 第一轮独立审核整改报告

> 审核 Commit：`08bb988b2a351bfdb72d839256afa06db2ba8848`（结论 NOT PASS）
> 本轮仅针对 R74–R78 与性能专项做定向整改，未重建治理系统、未增加准入流程、未扩大业务范围、未重构智能工作台。
> 所有耗时与成功率均为 macOS 本地合成 M3 应用实测，不冒充 Windows 内网验收结论。

## 1. R74 离线交付包修复（P0）

- 补齐实际运行依赖：`knowledge.schema.json`、`opencode.json`、固定版本 `playwright` / `playwright-core` / `@playwright/cli`、官方与业务 Skill、`.playwright/cli.config.json`、检查与启动脚本。
- 统一 Chrome 路径口径：新增 `scripts/chrome-path.mjs`，统一 `BA_CHROME_PATH` / `CHROME_PATH` → 平台默认 Chrome；`channel:"chrome"` + 可选 `executablePath`；CLI 通过 `PLAYWRIGHT_MCP_EXECUTABLE_PATH` 对齐；`windows-v038-check.mjs`、`windows-v038-start.cmd`、`playwright-preflight.mjs`、`playwright-runtime.mjs`、`playwright-cli/SKILL.md` 同口径。
- 全新目录实跑验证（`scripts/offline-v038-verification.mjs`）：复制 `release/v038-offline` 到全新临时目录，依次执行 `offline:check`、`version`、`workspace init`、`knowledge init-system`、`status`、`knowledge put`、`activate`、`run` 及真实 Chrome Playwright Library 业务执行。
  - 结果：`OFFLINE_VERIFICATION_PASS`；`activate.status=KNOWLEDGE_ACTIVATED`、`run.status=FORM_READY`、`apiCalls=144`、`cliCalls=0`、`readbacks=18`、`programElapsedMs=801`，`name` / `note` / `linked` 全部 `VERIFIED`。
  - 修复过程缺陷：macOS `/var` 符号链接导致 `UNSAFE_ASSET_PATH`（`realpathSync`）、`auth` 缺 `logout:null`、`selection` 缺完整 `contentRef`、`spawnSync` 阻塞内置 HTTP 服务（改为异步 `spawn`）。
  - `scripts/business-lite.mjs` 增加 `BA_PW_TRACE=1` 时打印错误堆栈，便于离线包现场排障。

## 2. R75 表格数据保护能力恢复（P0）

- 在 `add-row` 动作前通过 `protectRows` 采集原行字段值快照，最终回读 `verifyOriginalRows` 复验；原行值非预期变化即 `ROW_ORIGINAL_VALUE_CHANGED` → `STOPPED`，同时保留新增行唯一性与最终回读验证。
- 真实 Playwright 浏览器测试 `tests/playwright-m3-r64-r75.test.mjs` 正向/负向 5 项：`row-old-value`、`row-old-change`、`row-zero`、`row-multi`、`row-duplicate` 全部通过。

## 3. R76 R64 异步联动验证能力恢复（P0）

- `scripts/playwright-runtime.mjs` 恢复并强化行作用域绑定与观察门禁：`resolveRowScope`、`rowScopeCache`、`prepareObservations`、`recordObservationEffects`、`observeField`、`settledRead`、`verifiedRead`，覆盖观察基线、父字段实际变化判断、联动完成标记夹读与最终值验证。
- 修复 React 重渲染期间 `rowInventory` 先 `count()` 再 `evaluateAll()` 的撕裂窗口，改为单次 `evaluateAll` 采集全部行身份；动态下拉完成后统一等待弹层完全关闭，避免关闭动画污染下一字段归属判定。
- 专项 13 项：`r64-normal`、`r64-stale`、`r64-wrong`、`r64-rerender`、`r64-absent`、`r64-marker`、`r64-marker-wrong`、`r64-noop`、`r64-multi-noop`、`r64-multi-marker`、`r64-transitive-good`、`r64-transitive-bad`、`r64-final-drift` 全部通过。
- 汇总真实 Chrome 串行结果：`BA_PW_M3_NATIVE=1 node --test --test-concurrency=1 tests/playwright-m3-r64-r75.test.mjs` → `# tests 20 / # pass 20 / # fail 0`。

## 4. R77 Agent 自主探索减负（P1）

- 新增 `scripts/business-explore-scaffold.mjs`：`public` 输出可复用公共知识索引，`template` 生成 Schema 合法但显式标注 `verification.gaps` 的 V2 结构骨架，`validate` 即时结构校验；模板与脚手架均非业务知识或探索证据，不预置业务知识冒充真实探索。
- 空白工作区真实闭环见 `agent-acceptance.md` 第 5 节：仓库外纯净安装目录 + 空数据工作区，Playwright CLI session `ba-explore-r77` 真实观察登录、导航、复杂 `Exact code` 精确搜索下拉与异步 `Linked name` 联动，12 个资产分阶段 `validate` + `knowledge put`，`activate` → `KNOWLEDGE_ACTIVATED` / `AUTO_ACTIVATED`（1,920ms），`run` → `FORM_READY` / `STABLE_RUN_VERIFIED`（1,870ms，21 回读，0 CLI，0 模型调用，`name` / `exact` / `linked` 均 `VERIFIED`）。

## 5. R78 Playwright 技术契约统一（P1）

- 修订 `AGENTS.md`、`README.md`、`.opencode/agents/*`、`.opencode/commands/*`、`.opencode/skills/*` 与 `docs/design-v036/knowledge.schema.json` 中残留旧 `agent-browser` 约定；复核生产执行链路无隐式回退或冲突指令。
- 打通 `frame` iframe 链路：Schema → `business-locator.mjs` → `business-knowledge-schema.mjs` → `business-knowledge-compile.mjs` → `business-runtime-assets.mjs` → `playwright-runtime.mjs`；修复 `markerLocator` 重复 `frameLocator` 问题。
- 真实浏览器专项 `BA_PW_IFRAME_NATIVE=1 node --test tests/playwright-v038-iframe.test.mjs` → `# tests 2 / # pass 2 / # fail 0`。

## 6. 性能专项整改与同环境重采

- 优化项：删除冗余 `body.innerText` 读取与 400ms 失败标记等待；减少重复定位与底层轮询，充分利用 Playwright 原生自动等待；`rowInventory` 单次 `evaluateAll`；新旧引擎均补充首次成功率与实际重试次数统计（`assertCycles` / `catchRetries` / `popupBusy`，旧引擎 `pollCycles` / `catchRetries` / `selectFallbacks`）。
- 重采口径：`scripts/v038-performance-recompare.mjs` 使用同一台 macOS M3、同一 HTTP `127.0.0.1` 合成 M3 服务、同一 `agent-browser 0.45.1` 与 Playwright 1.66.1、同一业务 A/B、每业务同 10 轮不同数据序列、同一校验范围 `allFields:true + supplied`。Windows 生产预检仍为 win32-only，非 Windows 基准通过注入本机 `agent-browser` 传输与 `AGENT_BROWSER_ARGS=--no-sandbox` 实现同环境采集，不改生产代码。
- 稳定性修复：30 轮定向复现发现 `extendedSelect` 关闭等待仍使用严格 `popupOf`，虚拟列表多选关闭动画期间偶发 `DROPDOWN_FOREIGN_OPEN`（4/30）；对齐 `dynamicSelect` 的非严格有界收敛策略后，30/30 全部首次成功（P50 8,624ms）。
- 正式结果（每业务 10 轮、两引擎共 40 次，全部首次成功）：
  - 业务 A：P50 18,620 → 5,244ms（**-71.8%**）、P95 18,896 → 5,435ms、CLI 2,242 → 0、平均重试 3 → 6、最终回读阶段 P50 1,488 → 16ms。
  - 业务 B：P50 26,381 → 8,538ms（**-67.6%**）、P95 28,300 → 8,828ms、CLI 2,784 → 0、平均重试 4 → 11、最终回读阶段 P50 1,997 → 20ms。
  - 明细见 `performance-comparison.md` 与 `performance-recompare.json`。

## 7. 复验命令清单

```bash
npm test
npm run typecheck
npm run build
npm run preflight
npm run offline:pack
node scripts/offline-v038-verification.mjs
BA_PW_M3_NATIVE=1 node --test --test-concurrency=1 tests/playwright-m3-r64-r75.test.mjs
BA_PW_IFRAME_NATIVE=1 node --test tests/playwright-v038-iframe.test.mjs
BA_COMPARE_ROUNDS=10 node scripts/v038-performance-recompare.mjs
```
