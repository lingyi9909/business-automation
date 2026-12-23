# V0.3.8-playwright 架构保留与 Playwright 执行引擎设计

## 1. 基线与创新分支

- 基线：`experiment/knowledge-lifecycle-lite`，Commit `98bc5b66348c3eda09f5b9e38d4a451baf4b3622`（V0.3.7-lite，已审核）。
- 新分支：`feature/playwright-runtime-v038`，版本 `0.3.8-playwright`。
- 原 agent-browser 分支与 M4 资产/脚本保持不变，未被合并或修改业务语义；本分支不建设双执行引擎，也不在执行失败后隐式回退到 agent-browser。

## 2. 延续的架构能力

| 能力 | 保留情况 | 落点 |
|---|---|---|
| OpenCode Agent + 业务专项 Skill | 保留 | `.opencode/agents/business-browser.md`、`.opencode/skills/business-lite/SKILL.md` |
| 首次探索与日常执行分离 | 保留 | `scripts/business-lite.mjs` 的 `activate` / `run` / `diagnose` |
| auth/navigation/pages/components/businesses 分层 | 保留 | `scripts/business-knowledge-compile.mjs`、V2 知识闭包 |
| 公共知识跨业务复用 | 保留 | `liteDiscover` / `liteImpact` / 待复验机制 |
| 结构化知识编译 + 确定性执行 | 保留并替换执行层 | `business-knowledge-compile.mjs` → `playwright-runtime.mjs` |
| 验证成功即自动生效 | 保留 | `business-knowledge-lite.mjs` `activate` |
| 失败精确诊断 + 局部探索 + 最小修正 | 保留 | `liteDiagnose`、`codeClass`、`playwright-runtime.mjs` 错误分类 |
| R71/R72/R73 业务语义 | 全量回归通过 | `tests/business-knowledge-lite.test.mjs` |

## 3. 执行引擎设计（T04）

`scripts/playwright-runtime.mjs` 直接调用 Playwright Library，单次业务任务只创建一个 `Browser`、`BrowserContext`、`Page`：

- **零 CLI 子进程**：`metrics.cliCalls = 0`、`metrics.cliSubprocessCalls = 0`、`deterministicCliCalls = 0`、`modelCallsFromProgram = 0`。
- **Locator 优先**：`toLocator()` 按 `getByRole > getByLabel > getByTestId > getByText > 稳定 CSS` 构造，支持 `scope`、`frame`（`page.frameLocator`）与 `fallback`（`locator.or`）；禁止快照临时 `e1/e2` 引用与 ordinal 定位。
- **自动等待与可操作性**：使用 Playwright `locator.click/fill/selectOption/check/waitFor` 内建 actionability，删除旧引擎逐字段轮询；仅对业务状态收敛（异步搜索就绪、联动完成、最终回读）保留有界 `assertRetry`。
- **复杂控件策略**：
  - `dynamicSelect`（modern）：精确标记提交（`exactMarkers` 从槽位键解析）、`active-exact` / `unique-exact-active-owner` 高亮项校验、异步搜索加载状态、虚拟列表滚动与 `click-then-keyboard` 回退、Portal 弹层 `aria-controls` 归属校验。
  - `extendedSelect`（非 modern）：多选集合、精确标题清除、逐项点击与集合回读。
  - `pickerAction`：日期/时间/日期区间面板选择与回读。
  - `fill` / `select` / `check` / `uncheck` / `add-row` / `row-click`：使用原生 `selectOption`、布尔值映射 `uncheck`、表格主键行作用域绑定。
- **错误分类**：`LOCATOR_NOT_FOUND`、`DROPDOWN_ACTIVE_OPTION_NOT_FOUND`、`DROPDOWN_FOREIGN_OPEN`、`READBACK_MISMATCH`、`HTTPS_CERTIFICATE_ERROR`、`LOGIN_FAILED`、`SESSION_EXPIRED` 等，直接供 `liteDiagnose` 分类与局部修复使用。
- **有界清理**：`finally` 中统一关闭浏览器，始终标记 `CLOSED_AFTER_FORM_READY` / `AUTHENTICATED` / `CLOSED`，避免残留浏览器进程。
- **严格校验**：`checkPlaywrightSuccess` 对 `FORM_READY`、digest、阶段完成度、最终回读集合、原始行不变、新增行唯一、零 CLI/零模型调用做完整断言；`FORM_READY` 终点，不执行保存/提交/审批。

## 4. 探索层与官方 Skill（T02/T03）

- 固定版本：`playwright@1.66.1`、`playwright-core@1.66.1`、`@playwright/cli@0.1.27`，由 `package.json` `overrides` 与锁文件锁定；使用 `scripts/playwright-preflight.mjs` 可离线验证。
- `.playwright/cli.config.json` 固定 `channel=chrome`、`headless=true`、`ignoreHTTPSErrors=true`、`--no-sandbox`、`--disable-dev-shm-usage`；CLI 守护进程清除代理环境变量以避免内网地址被劫持。
- `.opencode/skills/playwright-cli/SKILL.md` 为官方 CLI 使用规范；`.opencode/skills/business-lite/SKILL.md` 继续负责业务探索策略、知识生成与生命周期控制。
- 统一入口 `/business-automate` 不变，用户只需提供业务名称、操作需求、测试数据与本次登录信息。
