# V0.1.5 第四轮整改（待独立审核）

基线 ce66eacb7b2d452242d8630a7eaad1d60cfc2558。第四轮结论 CONDITIONAL PASS 仅限候选适配器。无真实内网访问、agent-browser 或 Windows PowerShell，以下为候选研发交付而非 M02 验收。

## R18 P1 — 部分完成，实际能力/契约待验证

`src/agent-browser-adapter.ts` `verifyForm`：两轮完整逐项回读，每次严格比较原始业务值，每轮检查完整快照引用。`fieldConsistency:REPEATED_READBACK_ONLY` 明确仅观测稳定；`atomicityVerified:false`、`executeAuthorized:false` 永不改变。新增 `tests/native-adapter.test.mjs` 的首次回读后持续改值、URL/引用不变的反例，第二轮拒绝成功。不声称检测两轮之间瞬时变化、最后读取后变化或 TOCTOU；未验证原生 CLI 集中字段实际值的能力，不自行猜测新命令。

**替代设计提案（待独立审核）**：对无副作用夹具允许明确标记的重复观测；真实业务首先要求独占专用会话、真实页面身份及引用语义、稳定业务状态、经实际验证的集中取值（若原生支持）、最终提交前的独立验收及业务侧约束。如果原生 CLI 不提供足够强的原子读/动作绑定，不能通过多读几次升级成强一致性；须重新评审业务风险和可实现的弱契约，或禁止该业务。现有 Mock 的强契约不改变，正式提交/审批保持禁用。T15 不允许 JS/eval/DOM/CDP 等旁路。

## R19 P2 — 指标采集已实现，真实优化待实测

`src/agent-browser-adapter.ts` `#command` 单独累计摘要核验与子进程调用墙钟耗时，保留快照、调用、回读、写、错误及重试计数。子进程墙钟含 IPC 和浏览器执行，不能拆出纯启动耗时。`scripts/windows-fixture-suite.mjs` 自动记录三例脱敏指标。两轮回读增加必要检查，未跳过核验；实际命令计数由测试报告记录。先取得真实基线，再对精简快照、batch、集中回读、摘要与进程启动成本开展对照测试。当前仅测进程替身，不给出实际浏览器性能收益。

## R20 P2 — 文档更新

README、docs/acceptance.md、docs/m02-adapter-candidate.md 与本指南明确 V0.1.4 条件通过及 V0.1.5 状态，PR 描述同步更新。无真实浏览器验收声明。

## Windows 测试包

`dist/`、固定合成页、`native-fixture-approval.template.json`、`check-windows-environment.cmd`、`run-windows-fixture.cmd`、`scripts/windows-fixture-suite.mjs`、`docs/windows-fixture-guide.md`；无运行依赖、无需 npm 安装。正例/错误页/重复元素自动判定；非预期失败跳过后续场景。报告固定字段白名单、独立会话、清理未知明确输出。新增5项套件逻辑测试与1项 R18 回归，原89项覆盖保留，真实 Windows/agent-browser/Chrome 未实测。构建日志见 `docs/build-test-windows-package.log`。

不得在公开仓库提交本地批准配置、账号凭证、内网业务地址、原始快照或企业机密；不得合并 main、进入 M03 或开放真实 Execute Mode。

## 实际研发自测

Linux Node 22.16.0，TypeScript 5.8.3、@types/node 22.19.7、undici-types 6.21.0（预装精确版本）。独立临时目录 `npm ci --offline` 因缓存缺失失败，不宣称离线安装通过。第一次全量测试94/95通过，原有阶段截止时间分类测试发现定时器毫秒舍入可能将阶段超时误标为单操作超时。修复 `#command` 定时器依据最早截止时间分类并向上取整，不调整原断言；保留首次失败日志。重新类型检查、编译、两次独立构建比对均通过，95/95通过、0失败、0跳过。测试仍仅 Mock/CLI 进程替身/套件逻辑，未执行 Windows 原生浏览器。
