# V0.1.11 复杂页状态等待定向整改

## 1. 已知真实基线

用户报告 V0.1.10 Windows Node.js 24 真实 agent-browser：10-baseline PASS，54147ms / 112 CLI / 20回读；10-batch PASS，8891ms / 12 CLI / 20回读，耗时下降83.58%。不再优化这部分。复杂页 58232ms、89 CLI、0回读；`ACTION_TIMEOUT`、`complex-verify`、`wait-hidden`、commandIndex 89、target null、elapsedMs 58208。已核对原代码：关闭按钮点击仅检查返回成功和 URL，最终阶段以 `wait #fixture-popup-heading --state hidden` 的成功作为隐藏证据；CLI 超时导致未进入最终回读，等待目标未赋值且报告过滤掉 CSS selector。原协议替身直接根据布尔 `popup` 返回成功，未模拟真实 CLI 的 hidden 等待细节。现有报告不能区分 CLI 版本对 --state 的实际解析、祖先 Popover 隐藏状态判定，或点击未生效。不能断言真实根因已确定，也不延长阶段/命令超时。

## 2. R01/R02 定向变更

仍使用原来的无脚本 HTML Popover 和关闭按钮；不绕过点击或删除状态检查。新 `waitState`/`afterState` 配置使用 `target`、`expected`（visible/hidden/page）、`timeoutMs`，旧 waitFor/waitHidden 不再用于候选配置。配置固定合成范围、严格类型及选择器、100–15000ms 上限且不超过本阶段截止；实际示例状态等待均为10000ms，单命令仍默认15000ms，复杂阶段仍60000ms，独立测试总体上限仍600000ms。三重截止以 monotonic performance.now() 较早者为准，取消即停止。状态未达到时以200ms间隔进行只读观测，命令执行时间也计入状态截止；不存在写操作重试或失败后换工具。

- `visible`：先检查 URL，`get count` 必须唯一（0 表示尚未出现、继续有界等待），再检查 `is visible` 的布尔型 `data.visible`，复核 URL；非法响应、重复元素和命令错误直接失败。
- `page`：固定本地目标 URL，旧菜单 URL 仅允许等待本次声明的切换，其他 URL 立即拒绝；成功后下一阶段重新快照、验证两项页面特征并唯一定位，不复用前页引用。
- `hidden`（本例专用的原生 HTML Popover 关闭状态，不泛化任意企业弹窗）：检查页面 URL；`get count #fixture-popup` 必须为1，`get count #fixture-popup:popover-open` 和 `get count #fixture-popup:not(:popover-open)` 必须互补且精确为0/1。只有关闭选择器明确匹配1，才重新获取完整快照，确认页面特征唯一且“合成确认框”heading 不存在于可访问性引用；再次核对关闭选择器匹配1及 URL 才记录 CLOSED。仅凭元素消失、快照缺失、命令异常、非布尔/非整数结果均不能成功。仍开启则继续有界查询；矛盾时立即 STATE_INCONSISTENT。真实安装版本若不支持选择器/输出语义则失败并报告，不降级。
- 在关闭按钮动作后、最终双轮读回前、双轮读回后，共三次验证关闭证据。状态复核会产生新快照，但不将其引用用于此前已定位的操作。最后仍需11阶段完整完成、两轮7字段实际值共14次相等、会话关闭应答，才能判定候选通过。

原生命令参考官方 https://agent-browser.dev/commands （`get count` / `is visible` / `get url` / `snapshot`）。CSS `:popover-open` 是 Chrome 原生状态选择器，未在当前内网 CLI 实测。本地没有 agent-browser；不调用 JS/eval、CDP、Playwright、Puppeteer、Selenium 或业务接口，不声称已经实测 Chrome 行为或原子一致性。原生 Popover 与企业自定义 modal 的状态定义不同，后者不在此范围。

## 3. R03 诊断

报告 `results[0].diagnostic` 含 phase、command、commandIndex、target、stateTarget、expectedState、actualState、stateElapsedMs、commandDurationMs、timeoutSource、elapsedMs。target 使用固定合成选择器或定位键，不保存真实地址、原始输出、字段值、凭证或快照。actualState 表示最后可观测状态（NOT_OBSERVED / PRESENT / OPEN_OBSERVED / NOT_OPEN_OBSERVED / VISIBLE / HIDDEN / CLOSED / MISSING / AMBIGUOUS / INCONSISTENT / PAGE_MATCHED / PAGE_PENDING / PAGE_UNEXPECTED），不是完整一致性的承诺。timeoutSource: COMMAND → ACTION_TIMEOUT；STATE → STATE_TIMEOUT；STAGE/FIXTURE → STAGE_TIMEOUT。命令异常、输出协议不支持保留对应错误，不能认定隐藏。`complexEvidence.completedStages` 和 `stateObservations` 记录完成的阶段及成功观测；失败也保留已有证据。最终报告只有顺序完成全部11阶段、14次回读及3次 CLOSED 证据才判 PASS。已完成状态的报告不会被后来阶段错误改成成功。失败仍停止浏览器调用，`cleanupStatus:UNCONFIRMED` 表示后台状态未知。

## 4. R04 性能边界

先确保复杂页面正确运行；本轮不合并静态或复杂读回命令、不削弱 URL/快照检查、不改变静态 batch 分组，不承诺 CLI 次数降低。观察状态所需额外命令可能增加调用次数；实际复杂场景通过后再按阶段观测优化。

## 5. Windows 独立验收

解压 V0.1.11，双击 `run-windows-complex.cmd`，确认既有隔离的 agent-browser/Chrome、无业务会话/凭证/网络访问，输入 Y。仅执行 complex 一次（无规模选择），不运行 quick、standard、extended 静态测试，不安装 npm 依赖。`run-windows-extended.cmd` 选择 complex 的旧入口继续可用。Node >=22.16.0 包括24.x；环境配置及 T15 不变。报告 `reports/fixture-*.json`（最终文件，不是 checkpoint）应有 `PERFORMANCE_PASSED`、`results[0].outcome:PASS`、`metrics.readbacks:14`、`readbackPasses:2`、`complexEvidence.completedStages` 11项、三次 CLOSED 观测、`modelCallsFromProgram:0`、`atomicityVerified:false`、`executeAuthorized:false`。不支持的新原生查询必须保留失败，核对脱敏报告，不自动重试。对失败会话按内网既有隔离规范检查/清理，禁止误清理其他业务会话。

独立审核重点：原始配置的11阶段、三次关闭证据、错误分类、状态超时及单命令截止、真实 Chrome/CLI 返回语义、快照引用安全、静态回归与 T15。真实复杂页面通过前保持正式 Execute Mode、真实提交与审批禁用，不进入 M03、不合并主分支。

## 6. 本次实际研发验证

Linux Node 22.16.0 和 Node 24.11.1 分别运行全量自动化回归：153项全部通过、0失败、0跳过；保留原141项实质覆盖并新增12项。两种实际运行时的 TypeScript 类型检查和独立构建20/20一致。默认缓存离线安装首次失败（ENOTCACHED），改用容器已有独立本地缓存后 `npm ci --offline --cache /root/.npm --ignore-scripts --no-audit --no-fund` 成功，安装精确锁定 TypeScript 5.8.3、@types/node 22.19.7、undici-types 6.21.0。测试使用 CLI 协议进程替身，非真实浏览器；未重复真实静态性能测试。完整实际日志见 `build-test-v0111-node22.log`、`build-test-v0111-node24.log`。没有新增运行依赖。原核心执行器及静态写入/回读/批处理分组未修改，公共 CLI 截止增加状态级限制；原静态专项断言仍通过。
