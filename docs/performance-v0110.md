# V0.1.10 独立测试入口与复杂页面候选

## Windows 使用（无需新配置）

解压完整包，继续使用已有 Windows、Node.js >=22.16.0（含24.x）、agent-browser.exe、隔离 Chrome。双击以下入口，确认隔离环境后输入 Y。不安装 npm 依赖、不启动 OpenCode、TeamAI 或模型；找不到工具才询问已有安装路径。

| 入口 | 实际工作 |
|---|---|
| `run-windows-quick.cmd` | 相同三字段页，baseline 与 batch 各1次，新命名会话，日常快速验证 |
| `run-windows-performance.cmd` | 两种模式各10次，新命名会话，交替执行，独立于扩展测试 |
| `run-windows-extended.cmd` | 输入 10、20、30 或 all（默认）执行相应规模的两种模式；可输入 10-baseline / 10-batch（20、30 同理）单独定位问题；输入 complex 执行11阶段复杂合成页候选 |
| `run-windows-fixture.cmd` | 保留原三例 baseline 正/负例回归，独立运行 |

标准入口不再强制串联原三例、能力探测、热会话和扩展测试。历史 V0.1.9 聚合函数及其测试保留，不作为默认入口；新标准只采新命名会话，不能当成操作系统冷启动，也不再宣称同会话热启动性能。用户已确认 V0.1.9 原生 batch 能力，V0.1.10 仍严格解析每个 batch 结果、失败停止，不自动回退。若更换 agent-browser 版本，应重新核验 batch 顺序及 bail 能力。旧基线42 CLI、优化12 CLI 保持原路径，无过度优化。

每个执行样本打印当前 `[序号/总数]`、页面、模式、执行阶段、命令类型、累计 CLI 尝试数、已耗时；每5秒 heartbeat 即使在等待单命令时也显示进度。程序每轮结束后写出 `reports/fixture-<ID>-checkpoint-<序号>.json`（只新增，不覆盖，flush）；最终输出 `reports/fixture-<ID>.json`。Ctrl+C 取消时停止后续操作，已完成的样本和统计保留。若进程被强制杀死，无最终报告时使用最大序号的完整 checkpoint；正在执行的样本可能没有最终结果。错误报告中的 `diagnostic.phase/command/commandIndex/target/elapsedMs` 为固定合成阶段、定位键和计数，不包含原始快照、业务输入、路径或 CLI 原始输出。请优先回传最终脱敏报告，不要上传真实内网信息。

统计按页面、策略分组，保存预期/完成/成功样本数、complete、median、nearest-rank P95、min、max。10次的 P95 是最大值；不完整组的统计仅代表已成功样本，不可当作完整标准性能结论。quick/extended 各一次仅单样本。失败停止后不盲目重试、不续用失败会话。`cleanupStatus:UNCONFIRMED` 表明 daemon/进程树未证实清理；本地检查列出的专用会话，保持隔离。测试包不会提交或审批。

## T17-01 扩展失败排查

用户反馈 V0.1.9 Windows Node24 真实三字段：baseline 22200ms / 42 CLI / 6 snapshots；batch 8188ms / 12 CLI / 4 snapshots，分别下降63.12%和71.43%。整体 `PERFORMANCE_FAILED`, `EXTENDED_RUN_FAILED`，10字段 baseline 失败，未取得该行的 `error`、metrics 或逐命令证据。故不能确定是定位、CLI 退出、超时、回读、关闭会话还是报告判定问题，不能宣称已修复实际根因。

已检查固定扩展配置生成、定位规则、输入值、下拉枚举、双轮回读、错误分类、截止与清理边界。扩展控件增加显式可访问名称，减少名称不确定性；保留每次定位唯一性和回读，不把修改认定为已查明真实原因。V0.1.9 仅有扩展 batch 的 CLI 替身测试，本轮补齐 10/20/30 baseline 的实质回归，并保留原 batch 三例。原聚合器只在最后计算统计，先前结果可能因扩展失败不能形成统计；新分组入口持续保存数据和统计。原 CLI 单操作默认15秒、整轮比较上限600秒保持不变，不延长以掩盖失败。复杂阶段新增配置局部截止（本例每阶段60秒），仍受15秒单命令与整个任务截止共同限制。

下一步先独立运行 `10-baseline`，若失败提供该报告 `results[0]` 的 error/diagnostic/metrics；然后用 `10-batch` 单独验证。随后 20/30。不继续启动同一失败会话或扩大规模，直至明确真实原因。进程替身通过不等于真实 Windows 扩展通过。

## T17-03/04 复杂页面配置候选

`examples/native-fixture/complex-plan.json` 为受限声明式 JSON 配置，`src/complex-fixture-plan.ts` 校验有界纯 JSON、字段类型、值映射、定位规则、阶段依赖、动作组、等待/超时及最终读回绑定；不接受任意 CLI、脚本、外部 URL 或任意 selector。固定本地 `complex-menu.html` → `complex-form.html`；实际操作统一由既有私有 AgentBrowserAdapter 调用原生 CLI。只允许已声明的本地测试导航；不允许真实业务配置作为执行入口。每阶段必须重新快照、唯一定位并核对 URL/两项页面特征。阶段模式：single（结构变化操作单独执行）、batch（仅稳定文本和下拉写入）、verify（双轮最终观察）。所有阶段有前置依赖和 timeoutMs，错误/超时立即停。日期/时间以固定合成 selector + 原生 get count 唯一性 + fill/get value 验证，不假设所有企业日期组件都可用。配置字段 `data` 是合成参数，非业务凭证。

| 操作 | 合成候选证据及边界 |
|---|---|
| 输入框、下拉 | 保留原生 fill/select，独立字段批处理 |
| 单选、复选 | 原生 check/uncheck、is checked 候选映射；示例 check 两类，双轮布尔值校验；真实 CLI 输出待实测 |
| 日期、时间 | 原生 HTML date/time，固定选择器与计数，fill/get value；企业自定义日期选择器及真实 CLI 兼容待实测 |
| 字段依赖、条件显示 | HTML/CSS checkbox 控制显示、原生 wait，后续阶段新快照；不使用页面脚本 |
| 菜单、跳转 | 原生 click 本地链接，等待新页标记，重新识别 |
| 弹窗二次确认 | 原生 HTML popover + checkbox + 确认标记，再关闭并等待隐藏；无提交副作用。非浏览器 alert/confirm，也不是企业自定义模态框 |
| 局部变化/引用 | 进程替身刻意替换引用；HTML/CSS 可见性和导航结构变化重新捕获。真正 AJAX 局部刷新/异步组件 DOM 替换尚未验证/实现专用夹具 |
| 加载/出现等待 | 原生 wait 固定选择器、隐藏等待、外部单操作与阶段截止；不使用 wait --fn 或 JS |

阶段顺序：菜单 → 稳定字段 batch → 单选 → 复选触发显示 → 联动字段 → 日期 → 时间 → 打开确认框 → 勾选确认 → 等待确认标记并关闭 → 等待隐藏、全字段两轮读回。两轮读回不是原子一致性；`atomicityVerified:false` 和 `executeAuthorized:false` 保留。结构变化后不比较上一阶段引用，也不复用旧引用；最终两轮回读每轮前后重新捕获并核对引用。仅支持此合成配置候选，不宣称完整通用动态表单引擎、所有原生控制已实测或 M02 通过。真实日期/时间、checked、count、wait、popover、动态引用语义不支持即停止。原生命令候选参考 https://agent-browser.dev/commands 与 https://agent-browser.dev/snapshots；实际安装版本须通过测试确认。

## 独立复核

保留 V0.1.9 全部测试及原三例，核实新增扩展 baseline、复杂阶段、禁止任意命令、错误停止、进度/报告、取消、局部时限与统计口径。Linux CLI 协议替身不是实际浏览器。Node24 实际编译/测试日志见同目录。无运行依赖、无新增部署配置，不修改 Code-Harness 或 Mock 执行器核心，真实 Execute Mode/提交审批继续禁用。正式接入前仍需完整 M02 审核。

## 本轮研发实测证据

| 环境 | 全量测试 | 类型检查 | 独立构建比对 |
|---|---|---|---|
| Linux Node 22.16.0 | 141/141，0失败、0跳过 | 通过 | 20/20 |
| Linux Node 24.11.1 | 141/141，0失败、0跳过 | 通过 | 20/20 |

保留原123项，新增18项；10/20/30两模式、复杂流程及负例、配置拒绝、三入口及部分统计均为程序/CLI进程替身证据。`npm ci --offline` 因缓存缺失失败，实际使用已安装精确版本 TypeScript 5.8.3、@types/node 22.19.7、undici-types 6.21.0 构建。完整日志 `build-test-v0110-node22.log`、`build-test-v0110-node24.log`。真实 Windows 和 agent-browser 未在研发环境运行；交付 dist 不要求 npm 安装。
