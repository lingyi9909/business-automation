# V0.3.7-lite 验收结果（如实记录）

## 环境与实际运行边界

当前容器：macOS、Node v22.23.4。`agent-browser` **不在 PATH**，`BA_M3_NATIVE_CLI` 未设置，无授权内网测试系统、无测试凭证。
因此：

- **无法执行**真实 agent-browser 浏览器运行、真实 OpenCode Agent 自主探索、真实内网 A/B 业务验收。
- 仓库中依赖真实 CLI 的测试（`business-knowledge-m3-native.test.mjs` 等）在此环境按设计 **skip**，不判通过。
- 本轮**没有**伪造真实探索或浏览器记录，也没有用模拟数据冒充真实业务收益。
- 可以做的是：用 native-CLI 协议替身驱动**生产编译器、生产确定性执行器、生产结果校验器**端到端运行，验证轻量生命周期逻辑；这与真实浏览器验收是两回事。

## 1. 首次探索验收（协议级）

`tests/business-knowledge-lite.test.mjs` 用例 1：从无生效知识的 Workspace 开始，把 A/B 最小 V2 知识作为候选保存，调用 `liteActivate`：

- 结果 `KNOWLEDGE_ACTIVATED`，`verified=true`，`admissionStatus=AUTO_ACTIVATED`。
- 真实执行了登录（验证码请求/填写/提交）、导航、字段填写、最终回读，回读 3 项，`FORM_READY`。
- 自动写入 catalog.active 与 lite 索引，**没有** evidence 目录、manifest 目录、人工确认。
- 程序内部模型调用 0。
- 断言 `manifests=0`、`experience=0`、`verifiedBusinesses=0`。

真实内网首次探索待在 Windows 环境补测（见 remaining-work.md）。

## 2. 日常执行验收（协议级）

`tests/business-knowledge-lite.test.mjs` 用例 3：A、B 各用不同测试数据连续执行 3 次（共 6 次）：

- 全部 `FORM_READY`；最终字段回读校验准确（每次 1 项 final VERIFIED）。
- 断言 `modelCallsFromProgram=0`、`agentCliCalls=0`、`agentStatus=NOT_RUN`、`submissionAuthorized=false`。
- 断言目录 generation 不变、证据/Manifest 数量不变（日常执行不产生任何治理资产）。
- `liteInspect` 返回 `KNOWLEDGE_LITE_READY`，展示字段与阶段摘要。

原表格行与无关数据不变：本轮最小 A/B 夹具不含表格行；行保护能力由未改动的 `business-runtime.mjs` 承担，M4 原行回归测试（R64/R65）保持跳过/通过状态不变。

## 3. 局部修正验收（协议级）

`tests/business-knowledge-lite.test.mjs` 用例 2、4：

- 模拟登录失败：`liteActivate` 返回 `STOPPED`，`admissionStatus=FAILED`，原已生效闭包与 generation **完全不变**；`liteDiagnose` 返回 `AUTH_OR_SESSION` 分类与失败阶段。
- 业务字段定位修正：为 name 控件补备用定位，生成新 revision，`activate` 后业务 A 切换到新版本。
- 公共组件修正：`component:text` 新 revision 只对业务 A 验证生效；业务 B 保持旧 revision 并标记 `pending=true`，A 的生效不被 B 阻塞。
- 业务 B 下次执行时直接用新共享版本执行，本次执行即复验：成功 `FORM_READY`、`autoRevalidated=true`，清除 pending 并切换闭包；失败则保留旧闭包与 pending，不强制切换。
- 断言未验证业务不被强制切换、不需要所有业务同时验证。

## 4. 轻量化效果

见 [comparison.md](comparison.md)。核心数字：首次探索 9 → 3 环节，日常 5 → 1–2 步，修正 10 → 4 步；用户手动命令 7 类 → 2 类；日常程序内部模型调用 0。

## 5. 基础回归（真实执行结果）

在装好 npm 缓存依赖后运行：

| 检查 | 结果 |
|------|------|
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | added 3 packages（成功） |
| `npm run typecheck` | 通过，无输出错误 |
| `npm run verify-build` | Build consistency: 20/20 files match; 0 differences |
| `npm test` | 518 tests, 377 pass, 0 fail, 141 skipped, 0 cancelled |

141 项 skip 主要是依赖真实 agent-browser / Windows 环境的用例，与本轮改动无关；基线为 513 tests / 372 pass / 141 skip，新增 5 项轻量测试全部通过。

## 6. 未满足的验收项（必须如实声明）

任务书第五节中以下项**本轮未完成真实验收**，不是"通过"：

1. 真实 A/B 合成业务测试应用上的首次自主探索（需 agent-browser + 内网地址/凭证）。
2. A/B 业务各 3 次真实浏览器连续执行（FORM_READY、字段/联动、原行不变、耗时与 CLI 数据）。
3. 真实页面变化与公共组件变化的浏览器级局部修正。
4. 与 M4 的真实性能对比数据（耗时、CLI 调用）。

这些项需要在具备 agent-browser 与授权测试系统的 Windows 内网环境执行；本轮分支已具备可执行的 CLI 与测试夹具，但没有用模拟记录代替真实运行。
