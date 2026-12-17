# M02-B/C 原生 CLI 合成页候选适配器

> V0.1.4 历史设计：第四轮条件通过。V0.1.5 当前 Windows 一键入口及 R18/R19 更新见 [Windows 指南](windows-fixture-guide.md) 和 [第四轮整改](review-r4-remediation.md)。以下历史单轮回读、三次回读和命令计数不再是 V0.1.5 的当前行为。

## 结论与范围

第三轮独立审核 PASS 仅限 V0.1.2 Mock。用户确认 Windows 内网基础命令已验证可用；本轮据此实现候选，不要求重复采集已确认基础操作。未取得确切版本、JSON 响应样本、Windows 进程及 daemon 行为实测记录。开发环境 Linux Node 22.16.0 无 agent-browser，因此本轮没有启动真实 Chrome，也没有宣称 M02-A/B/C 通过。内网实际命令格式不匹配则 fail closed，禁止降级。正式 execute/resume 继续禁用；不进入 M03。

`src/agent-browser-adapter.ts` 内部 `AgentBrowserAdapter` 仅经 `runFixture` 可调用。它不实现现有 `BrowserAdapter` 强原子契约，不调用或假冒 `executeMock`，不返回 FORM_READY。固定服务、固定三张无副作用合成页、固定样例数据、配置驱动填写与最终回读，另用 `FIXTURE_VERIFIED` 表示本次**候选测试**通过。`atomicityVerified:false`、`executeAuthorized:false`、`businessStatus:NOT_CONFIRMED`、`checkpoint:NONE` 永远固定。真实通用执行接口的调整需审核。

## T15 命令白名单候选

参考公开 agent-browser 命令文档 https://agent-browser.dev/commands 与 https://agent-browser.dev/snapshots （仅用于候选语法，不作为企业内网验收证据）。唯一命令通道是批准的原生 CLI。所有参数以数组传递，shell:false，Windows 不使用手动拼接/转义。对每次启动核验批准路径、名称、SHA-256；版本首次精确匹配。独立随机命名会话、临时空配置、移除模型/代理/Agent 相关环境变量。未开放 `click`、`wait`、`batch` 或一般页面导航；仅候选以下固定命令：

| 意图 | CLI 参数（省略固定前缀） | 结果/约束 |
|---|---|---|
| version | `--config <临时配置> --version` | 规范化输出与批准记录相同 |
| open | `open http://127.0.0.1:<程序分配端口>/<固定页面>` | `success:true` 且 data 对象 |
| capture | `snapshot` | `data.snapshot` 字符串、`data.refs` 对象，role/name 精确匹配 |
| url | `get url` | `data.url` 严格等于当前固定页面 |
| fill/select | `fill/select @eN <值>` | `success:true`；严格引用与有限字面值；不接受前导短横线或空值 |
| read | `get value @eN` | `data.value` 字符串，严格比较原输入 |
| close | `close` | 仅成功路径请求关闭自己的会话；确认应答不等于 daemon 已退出 |

固定前缀：`--config <临时空配置> --session <随机会话> --allowed-domains 127.0.0.1 --json`。所有选项都是**待内网验证的候选**，即使用户确认基本命令也不能确认这些组合和响应字段。若实际 CLI 不支持任一必要选项、只提供包装器、JSON 形状不符、引用重发、命令结果不确定，保留错误码并提交能力缺口，不移除安全限制或转用脚本。原有 `native-preflight` 保持仅 version/help，候选入口独立。无 eval、浏览器 JavaScript、DOM、CDP、Playwright、其他浏览器控制或隐藏业务 API。

## 接口调整提案（待审核）

1. 原 Mock 接口的 `Scope`/`Snapshot`/`confirm` 强一致性保持不变。新候选采用 URL 前后校验 + 语义唯一快照 + 独立逐项值读取 + 最终快照引用比对；不能保证同一页面在两条 CLI 命令之间未被更换，也不能证明字段同时一致。不合成假的 pageId、generation 或 atomic capture。不能把测试通过转成真实业务 FORM_READY。建议实际版本验证后判断是否提供强一致性证据；若没有，需审批新弱契约、专用独占浏览器和业务风险控制，未经批准继续关闭通用入口。
2. 动态引用每次写前重新捕获，首次检查全部预期字段，后续逐步检查。末尾比较前后引用；若版本每次快照重发引用则保守失败，待实测评审。禁止把旧引用当作安全能力。不能证明动作时的真实引用生命周期；合成页无业务副作用。
3. 每条 CLI 及阶段采用单调截止时间、AbortSignal、子进程 kill 与有界等待。失败即停止所有后续命令，零自动重试；即使 kill 成功也返回 UNCONFIRMED（后台 daemon 未实证）。失败会话由授权操作员在隔离机本地核实并清理，不允许复用；成功 close 只表示 CLI 返回应答，仍不证明进程树已释放。阶段取消/超时实际浏览器停止与 Windows Job/进程树需要内网验证。
4. 可选备注不在三字段验收范围；仅固定无副作用夹具。真实业务缺省/空值处理仍需按 R16 声明并实现，未开放。页面全快照保留 heading 等身份特征；精简/批量策略必须基于实际能力验证，不能擅自忽略安全检查。

## Windows 验收（独立隔离测试账号，不访问业务网络）

使用批准 Node 22.16.0 及以上（含 24.x） 及原生 `agent-browser.exe`。先由管理员保证专用、无业务凭证、无可访问业务网络的 Windows 测试账号/Chrome 环境；禁止复用个人已登录浏览器或允许其他进程共享会话。实际 OS ACL、二进制/依赖保护、CLI 默认配置隔离与网络限制未实证。批准文件是本地诊断选择，不是生产授权。必须使用独立批准的可执行文件摘要及已确认版本输出，不能用任意程序自报摘要冒充批准。示例中所有值需替换，不把批准文件上传公开仓库：

```powershell
$approvedPath = 'C:\approved-tools\agent-browser.exe'
$approvedSha = '替换为独立批准记录中的64位小写SHA256'
$versionOutput = '替换为本地实际 --version 单行输出'
$policy = Join-Path (Get-Location).Path 'native-fixture-approval.local.json'
$record = @{path=$approvedPath;sha256=$approvedSha;versionOutput=$versionOutput;fixtureOnly=$true} | ConvertTo-Json -Compress
[System.IO.File]::WriteAllText($policy,$record,[System.Text.UTF8Encoding]::new($false))
node scripts/native-fixture-run.mjs $policy
```

正常期望退出0，`status:FIXTURE_VERIFIED`、`writeAcknowledged:3`、`readbacks:3`、`checkpoint:NONE`、`modelCallsFromProgram:0`；其他均失败，**先报告实际错误，不尝试绕过**。脚本自动启动回环服务器并关闭，不需要另开窗口。固定数据包含中文、空格、引号、`&`、`%`、括号；只作为参数数组传入，不接收任意业务输入。负向测试分别运行（期望非零退出且 `writeAttempts:0`）：

```powershell
node scripts/native-fixture-run.mjs $policy other
node scripts/native-fixture-run.mjs $policy duplicate
```

失败时报告中的随机测试 session 仅供本地清理，使用实际内网版本已确认的原生 session close 命令（不能 close --all，不能复用未知会话），检查后台进程及晚到动作；必要时隔离或结束专用测试账号会话。不要上传路径、原始快照、凭证或其他企业信息。报告状态、错误类别、统计和合成结果可脱敏提供审核。

## 指标及验收门禁

`commands` 是 CLI 尝试启动次数（含版本/关闭/URL/快照/回读），`snapshots` 快照调用次数，`cliElapsedMs` 累计调用路径墙钟时间（含摘要校验、CLI/IPC/进程启动、浏览器等待；非纯浏览器内部耗时），`writeAttempts`、`writeAcknowledged`、`readbacks`、`errors`（本阶段失败次数）、`retries:0`；`durationMs` 阶段墙钟总耗时。程序无模型调用通道，外部/CLI 内部实际请求数不可观测，标记 `NOT_OBSERVED`。没有将进程替身耗时作为浏览器基线。未来经能力验证再优化命名会话、精简快照、batch、集中回读和摘要核验开销。

现有73项回归保留；新增 Linux Node 22 原生进程替身及纯接口拒绝测试。它们验证参数传递、解析、范围限制、异常停止、独立回读与取消，不证明真实浏览器或 Windows。M02-A 仍需 19 项实测矩阵；M02-B 候选实现提交设计复核；M02-C 真实闭环待 Windows 验收。真实页面变更/引用失效、daemon 取消、证书、TeamAI 跨节点会话、实际 Chrome 隔离、模型性能、ACL、Explore Agent 权限隔离及构建离线安装均未验收。完整 M02 未通过，不合并主分支，不启动 M03。
