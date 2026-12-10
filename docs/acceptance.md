# V0.1.10 当前验收边界

V0.1.9 用户反馈已真实验证三字段 batch（22200ms → 8188ms，42 → 12 CLI，6 → 4 快照），10字段 baseline 的 EXTENDED_RUN_FAILED 仍待精确错误证据。V0.1.10 拆分 quick/standard/extended、逐轮落盘、进度心跳、扩展 baseline 回归及复杂页配置候选，真实 Windows 仍待独立验收。复杂页仅固定合成范围，日期/时间、勾选、等待、动态元素、popover 真实协议待测；AJAX 局部刷新及真实自定义组件未实现专用测试。参见 [V0.1.10 指南](performance-v0110.md)。T15、正式执行禁用、M03 门禁不变。

## 历史验收边界（保留）

# V0.1.8 当前验收边界

第三轮独立审核 PASS 仅限 V0.1.2 Mock。第四轮对 V0.1.4 原生 CLI 候选 CONDITIONAL PASS；研发89项在审核环境71通过、18平台跳过，独立诊断16项通过。真实 agent-browser/Chrome 尚未集成验收。

| 阶段 | 当前状态 | 证据及限制 |
|---|---|---|
| M01 | 部分确认 | 用户确认基础命令，实际版本、Windows 专项与性能基线未取得 |
| M02 模拟原型 | V0.1.2 独立 PASS | 原有强契约保持不变 |
| M02-A | 待完整实测 | 原生命令能力矩阵、结构化输出、精简/批量/集中读取及取消 |
| M02-B | 候选代码，V0.1.4 条件通过 | V0.1.5 两轮回读与指标；CLI 进程替身不是真实浏览器 |
| M02-C | Windows 一键测试包就绪，待实测 | 正例、错误页及重复元素；无脚本、无提交、无真实业务 |
| M03–M06 | 未启动 | 完整 M02 审核前不进入依赖阶段 |

R18：持续字段变化可被第二轮回读发现，但不能证明原子一致性。集中原生读值能力及正式替代契约待审核，execute/resume 禁用。R19：先采真实计数及墙钟数据，不以替身耗时推断性能，不跳安全检查。R20：本文件、README、PR 描述及 Windows 指南同步更新。

`SUITE_PASSED` 仅表示三例符合候选验收预期。资源清理仍可能未知；Windows/Chrome 隔离、真实 CLI 输出、daemon 停止、引用生命周期、TeamAI、实际性能及离线安装待验收。禁止合并 main、禁止真实提交审批、禁止任何 T15 旁路。参见 docs/windows-fixture-guide.md、docs/review-r4-remediation.md、docs/build-test-windows-package.log。

V0.1.6 仅优化 Windows 启动：PATH 探测、受保护的独立批准记录比对、固定版本探测、Node/Chrome 检查、内存配置及一键确认。无修改核心执行器、适配器、正式授权及三例验收断言；真实 Windows、ACL、Chrome 实际选择与进程隔离仍待验收。详见 Windows 指南。

V0.1.7：仅合成模式移除管理员批准文件及预设摘要/版本门槛；元数据一次性观测，普通合成页每命令不重复哈希。既有严格诊断入口和正式执行禁用不变。测试账号确认隔离，不使用真实数据。实际 Windows/agent-browser 集成及性能仍待实测。

V0.1.8：Node.js 最低正式版本 22.16.0，不限制主版本（含 24.x）；Linux 子进程夹具仍保留原断言，支持版本均执行。仅版本兼容调整，真实 Windows/agent-browser 集成仍待实测。

## V0.1.9 性能候选验收
用户报告 V0.1.8 真实 Windows 三例 SUITE_PASSED；正常表单 22451ms / 42 CLI / 6 快照 / 22367ms CLI 累计 / 程序模型0。V0.1.9 性能目标、原生 batch 能力探测、10次样本及静态扩展方案见 [performance-v019.md](performance-v019.md)。不得将 CLI 替身12次计数等同真实性能；原子一致性、动态联动、后台清理仍待验证，正式 Execute Mode 和 M03 门禁不变。
