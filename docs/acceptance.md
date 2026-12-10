# V0.1.6 当前验收边界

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
