# V0.1.11 Windows 当前入口

本轮仅需双击 `run-windows-complex.cmd`，确认既有隔离测试环境后输入 Y；无需选择规模、安装依赖或配置环境。详见 [复杂页定向整改指南](complex-state-v0111.md)。原 quick / performance / extended / fixture 均保留，暂不重复已通过的静态性能测试。

# V0.1.10 Windows 当前入口

请优先使用 [V0.1.10 快速/标准/扩展独立入口指南](performance-v0110.md)。不再默认串联所有测试，仍保留原三例 `run-windows-fixture.cmd`；Node24、无管理员/配置门槛不变。下文历史版本入口及约束供追溯，旧性能聚合流程不再作为默认启动方式。

# V0.1.9 Windows 内网一键测试

## 操作（无需管理员预配置）

1. 解压完整测试包到本地目录。使用现有 Windows Node.js 22.16.0 及以上（含 24.x）、agent-browser 和 Chrome，不需 npm、OpenCode、TeamAI、模型或重复安装。Node.exe 应在 PATH。
2. 双击 `run-windows-fixture.cmd`。程序只在本机绝对 PATH 目录查找原生 `agent-browser.exe`；找不到时输入已安装的 exe 绝对路径（含空格可带引号）。不支持 .cmd/.bat/.ps1 包装器或网络路径，不自动下载。Chrome 常见位置未检测到仅提示确认已有环境。
3. 确认显示的 CLI 是自己已安装且可使用的工具，Chrome 不复用任何登录业务的会话，测试环境不含真实凭证、与业务网络隔离；输入 Y。无需编辑 JSON、独立批准记录或预设版本/摘要。版本和 SHA256 仅在确认后一次性采集，采集失败记 NOT_AVAILABLE，不影响测试。程序不自行授予正式业务权限。
4. 自动运行三例，结束后在 `reports/fixture-*.json` 找最新正式报告。可选 `check-windows-environment.cmd` 仅检查工具位置，不执行浏览器操作。命令行等效入口 `node scripts/windows-fixture-suite.mjs --interactive`（需要交互终端）；不会安装或修改系统配置。

## 预期

| 场景 | 预期 |
|---|---|
| form | FIXTURE_VERIFIED，三字段填写、两轮共六次回读及关闭应答 |
| other | LOCATOR_NOT_FOUND，零写 |
| duplicate | LOCATOR_AMBIGUOUS，零写 |

仅回环合成页，无真实业务提交或自动保存。所有浏览器操作只能用 agent-browser 原生 CLI，固定参数数组及操作白名单；禁止 eval、注入 JS、CDP、其他引擎或失败降级。旧严格诊断入口仍保留，普通一键入口不使用批准记录。正式 Execute Mode 与真实审批继续关闭。

报告 `SUITE_PASSED` 仅说明三例符合预期，不代表原子一致性或完整 M02。`REPEATED_READBACK_ONLY` 只表示重复观察一致。失败/超时停止后续动作，独立会话的后台 daemon 清理可能未知；只在隔离环境按实际原生命令检查和清理报告列出的随机测试会话，不清理其他人的会话。若无法确认清理，不复用该环境。

## 性能和报告

- `executionElapsedMs`：三例执行墙钟耗时，不包括人工确认和前置元数据采集。
- `browserMetrics`：三例的 CLI 命令、快照、回读、错误、重试等合计；`results` 含每例耗时和指标。正常表单的 `durationMs` 用于与等价逐步模型操作比较。两个负例单独计算。
- `cliElapsedMs`/`processElapsedMs` 含启动、IPC、浏览器及等待，不是纯浏览器内部耗时。`environment.observationElapsedMs` 和 `versionProbeAttempts` 为一次性诊断开销，与业务 CLI 计数分开。普通合成模式不重复摘要校验，`digestChecks=0`；旧严格诊断入口仍保留校验。
- `modelCallsFromProgram:0` 表示程序没有模型调用通道，外部模型调用 `NOT_OBSERVED`。不把替身数据当成真实浏览器性能，也不宣称已经获得加速倍数。
- 报告含工具 SHA256 和受限版本号供诊断，不含路径、页面内容、输入值、原始输出或凭证。回传前请检查。若不允许分享二进制摘要，可删掉 SHA256 字段。

若无法启动，先确认 Node.js >=22.16.0 和现有原生 exe；若报告 NODE_VERSION_UNSUPPORTED，说明版本低于最低要求或不是正式版本；若 CLI 输出格式或命令不兼容，报告会失败关闭，不会降级其他控制通道。当前 Linux 回归不等于 Windows/真实 CLI 实测，后续优先用实际报告推进验证。

## 性能对比入口
双击 `run-windows-performance.cmd`，确认隔离后自动执行基线及 batch 能力探测、10次/模式的新会话和复用会话比较，以及10/20/30字段静态扩展测试。见 [performance-v019.md](performance-v019.md)。保留原三例入口，不增加配置。
