# V0.3.8-playwright 新旧引擎性能对比（整改后同环境同协议重采）

> **口径声明**：本次为 macOS 本地同机、同 HTTP 协议、同合成应用、同业务 A/B、同数据序列、同样本量、同校验范围的正式重采，**不是 Windows 内网验收结论**。Windows 内网仍须按任务书第六节在相同硬件、相同浏览器、相同测试数据与等待条件下重采。

## 1. 对比条件（同协议重采）

| 项 | 旧引擎 agent-browser（V0.3.7-lite） | 新引擎 Playwright（V0.3.8-playwright） |
|---|---|---|
| 硬件 / 系统 | 同一台 macOS M3 | 同一台 macOS M3 |
| 浏览器 | 本机 Chrome + `agent-browser 0.45.1` | 本机 Chrome + `playwright 1.66.1` |
| 测试应用 | `fixtures/v033/m3-server.mjs`，业务 `register-a` / `register-b` | 同左 |
| 传输协议 | HTTP `127.0.0.1:<ephemeral>` | HTTP `127.0.0.1:<ephemeral>`（同端口、同进程） |
| 编译器 / 校验器 | 同一套 V2 生产代码与 `allFields:true + supplied` | 同左 |
| 样本量 | 每业务 10 轮不同数据（共 20 次） | 每业务 10 轮不同数据（共 20 次） |
| 模型调用 | `modelCallsFromProgram: 0` | `modelCallsFromProgram: 0` |
| 采集脚本 | `scripts/v038-performance-recompare.mjs` → `performance-recompare.json` | 同左 |

Windows 生产预检 `scripts/windows-fixture-preflight.mjs` 仍保持 win32-only；非 Windows 基准在对比脚本内注入本机 `agent-browser 0.45.1` 传输与 `AGENT_BROWSER_ARGS=--no-sandbox`（沙箱启动参数），生产逻辑未改动。

## 2. 日常确定性执行对比（每业务 10 轮）

| 业务 | 引擎 | 均值 | P50 | P95 | CLI 子进程 / API | 回读 | 首次成功率 | 平均重试次数 | 最终回读阶段 P50 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | agent-browser | 18,567ms | 18,620ms | 18,896ms | 2,242 / 0 | 34 | 100%（10/10） | 3 | 1,488ms |
| A | Playwright | 5,272ms | 5,244ms | 5,435ms | **0** / 749 | 46 | 100%（10/10） | 6 | 16ms |
| B | agent-browser | 26,646ms | 26,381ms | 28,300ms | 2,784 / 0 | 43 | 100%（10/10） | 4 | 1,997ms |
| B | Playwright | 8,576ms | 8,538ms | 8,828ms | **0** / 967 | 55 | 100%（10/10） | 11 | 20ms |

- **中位耗时下降**：A **71.8%**（18,620 → 5,244ms），B **67.6%**（26,381 → 8,538ms），均超过「下降至少 30%」目标。
- **P95 下降**：A 71.2%（18,896 → 5,435ms），B 68.8%（28,300 → 8,828ms）。
- **首次成功率**：两引擎两业务均 100%（40/40 全部无失败原因）。
- **实际重试次数**：Playwright 每次执行 6 / 11 次有界重试（主要来自虚拟列表滚动与弹层收敛的 `assertRetry`/`catchRetries`），均属于受控自动等待，无失败重试；旧引擎 3 / 4 次轮询/回退重试。
- **结构收益**：CLI 子进程 2,242 / 2,784 → **0**；最终回读阶段 1,488 / 1,997ms → 16 / 20ms。

## 3. 优化项与稳定性修复

1. 删除冗余 `body.innerText` 读取与 400ms 失败标记等待，使用 Playwright 原生自动等待与有界业务状态收敛。
2. `rowInventory` 由「先 `count()` 再 `evaluateAll()`」改为单次 `evaluateAll`，消除 React 重渲染撕裂窗口。
3. 动态下拉与多选下拉关闭动画统一使用非严格有界收敛 `popupOf(a,{strict:false})`；30 轮定向复现曾发现 `extendedSelect` 遗留严格等待导致 4/30 偶发 `DROPDOWN_FOREIGN_OPEN`，对齐修复后 30/30 首次成功（P50 8,624ms）。
4. 保留业务级必要校验：原行字段值保护、新增行唯一性、R64 联动观察基线与完成标记、最终回读验证（真实浏览器 20/20 通过）。

## 4. 历史口径对照（不作达标依据）

整改前 `08bb988` 曾使用不同协议（旧引擎 HTTP / 新引擎自签名 HTTPS）、不同样本量（3 次 vs 20 次）采集参考数据，显示 Playwright P50 A 增加约 14.2%、B 增加约 4.8%。该文件当时的口径差异已在本节保留说明，**不作为本次达标或整改结论**；本轮以第 1–2 节同协议重采为准。

## 5. 复杂控件专项

整改后重采的 20 轮自签名 HTTPS 本地专项见 `benchmark-local.md`：普通下拉框 180 样本、异步搜索下拉框 240、虚拟列表及复杂弹层 60、异步联动字段 240、动态表格行定位 240、原生 `selectOption` 20，首次执行成功率均为 100.0%；完整业务 A/B 各 20 次 P50 分别为 5,273ms / 8,641ms。agent-browser 在相同控件维度的同规模专项数据未采集，故不给控件级加速比。
