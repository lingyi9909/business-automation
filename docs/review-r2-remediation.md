# M02 第二轮审核整改 — V0.1.2

> 历史记录：本文的 22.x 限制仅适用于当时版本；V0.1.8 起当前运行策略为 Node.js >=22.16.0（含 24.x），请以最新 Windows 使用说明为准。

基线 PR #1 / a4ac028a0cf32870c72266b514fab48163bccb19。审核为 CONDITIONAL PASS（仅模拟原型）。保持原架构、原分支；正式 Execute Mode 禁用。以下为研发侧结论，待独立复核。

| 编号 | 状态 | 修改位置及前后行为 | 验证 |
|---|---|---|---|
| R14 | 已完成原型整改 | `src/runner.ts` Deadline、executeMock 最终守卫；原来只依赖 timer/AbortSignal，现以 performance.now() 建立单操作与阶段实际截止时间，前后、异常及最终成功前检查；超时中止信号并走原清理逻辑 | `tests/review-r2.test.mjs` 5 项，包括 80ms/10ms/20ms 精确复现、仅操作超时、最终确认、异常掩盖及已发生填写后超时；无后续填写、无 FORM_READY；已发生动作不声称回滚 |
| R15 | 已完成规范及 Linux 复测 | `tests/review-regression.test.mjs` 平台判定为 Linux Node 22.16+（22.x），保留 PID ESRCH、超时、输出上限、摘要拒绝原断言；README 和锁文件 | 当前 Linux Node 22.16.0 锁依赖离线安装、类型检查、干净编译及 14 文件独立构建比对，64 项全通过；macOS/Node26 不支持，Windows 进程树待验证 |
| R16 | 已完成本轮设计约束；真实策略待实现 | `docs/execution-config-spec.md` 缺省与空字符串不同；未来保留/清空/默认/忽略均需显式审核，未声明拒绝真实执行 | `tests/review-r2.test.mjs` 2 项，记录 Mock 缺省残留及显式空值回读；不把残留视为真实业务安全 |
| R17 | 待处理（非阻塞） | 静态表单前置全量定位检查暂缓，动态联动仍按现有依赖及代次检查 | 不减弱最终独立验收；真实 Adapter 接入时再设计静态预检 |

R14 同步阻塞期间 JavaScript 不能强制终止底层操作，实际截止检查在恢复执行后拒绝超时成功；保留原取消清理和未确认状态，不宣称已回滚。阶段时限从执行入口起算，单操作时限从调用包装开始。两个截止时间同时过期时优先阶段超时。

## 自测与复现

在项目目录，以企业批准的 Node 22.16+（22.x）、锁文件及批准缓存执行 `npm ci --offline --cache <approved-cache> --ignore-scripts --no-audit --no-fund`，`npm run typecheck`，`npm run verify-build`（覆盖 dist 前），`npm test`。完整日志 `docs/build-test-r2.log`。原57项覆盖保留，新增7项；独立审核的其他原始测试脚本未提供，不能宣称直接运行其脚本。

## M01 与剩余事项

`docs/m01-validation-checklist.md` 提供内网待验证矩阵；未取得真实 agent-browser、TeamAI、Windows、OpenCode、私有模型的实际证据。正式入口、真实提交/审批、真实 Adapter、Windows ACL/进程树、业务可选字段真实策略及静态预检尚未完成。不得将本轮 Mock 测试作为完整 M02 验收或 M03 启动许可。
