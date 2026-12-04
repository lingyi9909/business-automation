# V0.1.5 Windows 内网测试包使用说明

## 1. 前提（不用重新下载安装浏览器工具）

- 企业已批准的 Windows 专用测试账号、Node.js 22.16+（22.x）、原生 `agent-browser.exe` 和 Chrome。Node 已加入 PATH，命令行入口使用当前环境的 Node；禁止使用未获批准的 PATH 程序。npm 和 OpenCode、TeamAI、私有模型均不需要。
- 管理员确认 Chrome/agent-browser 不复用任何已登录真实业务的会话，测试账号无真实凭证，业务网络被隔离，只允许本地合成页。测试包不会修改系统网络或 ACL，也不能证明 Chrome 进程隔离；未经确认不运行。只读 preflight 检查 Node/批准摘要，标准 Chrome 安装路径探测仅供参考（非标准安装可能存在），不启动浏览器。
- 由企业授权人员从独立批准记录取得 agent-browser 可执行文件 SHA-256 和实际版本输出；不能把任意下载程序自报的摘要作为批准依据。需要原生 exe，而非 .cmd/.bat/.ps1 包装器。请使用规范绝对路径，不用快捷方式、符号链接或网络路径；包及工具应置于受控本地目录，测试期间不可被其他主体替换。
- 版本参数、JSON 结构、`--allowed-domains` 等组合仍需实际内网验收。任何不支持的能力均失败关闭，不删除安全限制、不转 JS 或其他工具。

## 2. 只配置一次

解压完整工程。将 `native-fixture-approval.template.json` 复制成 `native-fixture-approval.local.json`（双击启动也会自动创建模板并停下）。使用文本编辑器填写：

```json
{
  "path": "C:\\approved-tools\\agent-browser.exe",
  "sha256": "替换为独立批准记录中的64位小写十六进制摘要",
  "versionOutput": "替换为已确认的实际 --version 单行输出",
  "fixtureOnly": true
}
```

Windows JSON 路径中的反斜线需要写成 `\\`。使用 UTF-8。若需确认已批准文件的摘要，在 PowerShell 中对实际文件运行 `Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\approved-tools\agent-browser.exe'`，与独立批准记录比对；不要仅凭计算出的摘要批准未知文件。版本输出必须准确，前后空白由适配器 trim 后比对，不接受任意额外 CLI 参数。

## 3. 一键执行

双击 `run-windows-fixture.cmd`：环境预检通过后确认隔离环境，输入 Y 开始。也可先双击 `check-windows-environment.cmd` 仅执行静态预检。前者不需要另开服务器窗口，会自动为每例启动随机回环端口、随机命名会话。报告自动保存 `reports/fixture-<随机ID>.json`，预检和正式测试分别生成报告。查看 `mode: windows-native-fixture`、`status: SUITE_PASSED/SUITE_FAILED` 的正式测试报告；`PREFLIGHT_PASSED` 仅说明静态预检通过。退出码 0 为候选用例全部符合预期，其他为失败或未运行。终端高级用法（在确认隔离前不要运行第二条）：

```powershell
node scripts/windows-fixture-suite.mjs --check
node scripts/windows-fixture-suite.mjs --isolated-fixture
```

脚本固定使用本地 `native-fixture-approval.local.json`，不能通过参数传入任意 URL/CLI/脚本。Linux/macOS 上 Windows 入口明确拒绝（可运行自动化测试）。不需要安装 npm 依赖；dist 已编译。Windows 脚本未在本轮开发容器实测，须由独立审核者实测。

## 4. 验收三例

| 场景 | 预期 | 额外条件 |
|---|---|---|
| form | FIXTURE_VERIFIED | 写入确认3次，回读6次（2轮），关闭应答，非原子 |
| other | LOCATOR_NOT_FOUND | 标题相同但身份不同，零填写 |
| duplicate | LOCATOR_AMBIGUOUS | 重复字段，零填写 |

三例各自新建会话，预期负例才会继续下一独立用例；非预期错误或取消停止剩余用例。没有重试。每个失败会话不再调用任何 CLI（包括 close），后台 daemon 或延迟操作的状态可能未知。报告列出本次随机会话名供本地清理。正例关闭应答也不是进程树退出证明。验收人员须在隔离账号内按实际版本已验证的原生指定会话关闭方法清理这些会话，检查迟到动作及进程；不得使用 close --all 或清理其他人的会话。无法确认时保持测试环境隔离，不复用，不开展真实业务。取消可 Ctrl+C，仍须确认清理。Windows 进程树终止和 daemon 状态需专项实测。

## 5. 报告与性能

报告只保留固定错误类别、候选状态、运行平台/Node 版本、受限版本字段、随机测试会话及计数/耗时；不含批准路径、二进制摘要、CLI 原始输出、截图、业务输入或环境变量。仍应由操作人员检查并脱敏后提供审核，勿把 `.local.json` 或原始帮助/快照上传公共仓库。

- `commands` CLI 启动尝试数（含版本及关闭）；`snapshots`；`readbacks`、`readbackPasses`；`writeAttempts`、`writeAcknowledged`；`errors`、`retries`。
- `digestChecks` 与 `digestElapsedMs` 为每次启动前核验的次数与墙钟时间；`processElapsedMs` 为 spawn 到完成/超时的累计墙钟时间（含进程启动、IPC、浏览器、输出与清理等待），不是纯进程启动时间或纯浏览器内部时间；`cliElapsedMs` 含整个命令调用路径；`durationMs` 为阶段总耗时。
- `modelCallsFromProgram:0` 表示程序没有模型调用通道；CLI 或其他进程的模型调用不可观测。请在隔离环境独立核验。不能把 Linux 进程替身耗时当作浏览器基线。

R18 两轮逐项比较只能发现可观测、持续变化，不能证明原子一致性。`atomicityVerified:false`、`executeAuthorized:false` 始终固定。R19 先跑基线，再根据实际版本验证精简快照、集中取值、batch、快照复用及摘要/启动成本；不得跳过安全检查。正式业务仍禁用。

## 6. 故障处理

`LOCAL_CONFIG_CREATED`：编辑本地配置重试。`WINDOWS_NODE22_REQUIRED`：使用已批准的 Windows Node 22.16+。`LOCAL_APPROVAL_REQUIRED`：检查配置/JSON/路径/版本。`NATIVE_DIGEST_MISMATCH`/`NATIVE_EXECUTABLE_DENIED`：停止，核对批准记录。`CLI_VERSION_MISMATCH`：核对批准版本，不能盲目改成任意输出。`CLI_EXIT_FAILED`/`CLI_OUTPUT_UNSUPPORTED`/`CLI_REJECTED`：候选 CLI 命令组合可能与内网版本不兼容，请提交脱敏能力缺口，禁止降级浏览器操作方式。超时/取消后检查隔离与资源清理。
