# V0.1.6 Windows 内网测试包使用说明

## 1. 普通用户：双击即可测试

- 使用企业批准的 Windows 专用测试账号、Node.js 22.16+（22.x，加入 PATH）、原生 `agent-browser.exe`、Chrome。无需 npm、OpenCode、TeamAI、私有模型或重复安装浏览器。
- 解压到受控本地目录；管理员预先部署下述独立可信批准记录及隔离措施。
- 双击 `run-windows-fixture.cmd`：自动定位 Node.exe、agent-browser.exe，检查 Node 版本，计算并比对 SHA-256，检测 Chrome，调用已批准 CLI 的固定 `--config <临时空配置> --version` 并与批准版本比对。随后确认隔离环境，输入 Y 自动执行三例并生成报告。无需编辑或生成 `.local.json`；内部运行配置在内存中固定 `fixtureOnly:true`。正式运行再次进行预检，适配器每条命令仍校验摘要。`check-windows-environment.cmd` 可单独预检，不打开页面；预检只运行批准后的版本探测。
- 若找不到 Node，启动脚本提示将批准的 Node.exe 加入 PATH（此时无法生成 Node JSON 报告）；若 PATH 未找到 agent-browser.exe，自动尝试独立记录中的批准路径，若 PATH 命中不同文件则停止。Chrome 检查 PATH 和常见安装目录；非标准安装可由管理员加入 PATH。检测 Chrome 存在不证明 CLI 实际选择的浏览器或配置文件已隔离。
- 预检报告 `PREFLIGHT_PASSED` 不等于浏览器操作通过；正式测试报告 `SUITE_PASSED/SUITE_FAILED`，均保存在 `reports/fixture-<随机ID>.json`。退出码 0 代表当前候选测试符合预期，不是完整 M02 验收。

## 2. 管理员：一次性部署可信批准记录

自动计算摘要不是授权。本版不接受包内旧 `native-fixture-approval.local.json`、模板、环境变量或命令行提供的信任根，不会自动批准 PATH 文件。管理员在 **`C:\ProgramData\BusinessAutomation\trusted-agent-browser.json`** 部署经独立审批的记录（当前固定标准 Windows C 盘信任位置，不支持用户自定义；非标准系统盘需经审核调整部署）。示例见 `trusted-agent-browser.admin.template.json`，将实际批准信息填入受保护记录，不使用样例值，不将实际记录放入项目或提交 GitHub：

```json
{
  "schemaVersion": 1,
  "path": "C:\\approved-tools\\agent-browser.exe",
  "sha256": "独立批准记录中的64位小写十六进制摘要",
  "versionOutput": "批准的实际 --version 单行输出"
}
```

管理员须确保 ProgramData、BusinessAutomation 目录、记录、工具及工程代码由受信任主体管理，普通测试账号无修改/替换权限（包括父目录、重解析点及二进制依赖）；不允许普通用户创建自己的可信记录。预检检查目录及文件非符号链接、规范路径、记录结构、独立路径/摘要和版本。Windows ACL、硬链接/重解析点全量检查、校验到启动间竞态及真实进程树尚未实测；程序不能证明 ACL 已部署，未确认时不得运行。Node.exe 同样必须由管理员批准并保护。旧本地批准模板仅保留历史/独立诊断兼容用途，不是新启动入口的信任来源。

## 3. 隔离与启动边界

管理员确认 Chrome/agent-browser 不复用任何已登录真实业务的会话，测试账号无真实凭证，业务网络隔离，仅允许本机合成页。测试包不修改系统 ACL 或网络。未经确认不得运行。命令行固定入口（仅授权测试账号，在确认隔离后执行）：

```powershell
node scripts/windows-fixture-suite.mjs --check
node scripts/windows-fixture-suite.mjs --isolated-fixture
```

预编译 dist 可直接运行。Windows 真实启动及 Chrome/agent-browser 兼容性仍待实测；Linux/macOS 上 Windows 入口拒绝，单元测试仅验证自动探测逻辑。T15 保持原生 CLI 唯一浏览器通道，未验证命令失败关闭，不降级。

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

`TRUSTED_APPROVAL_REQUIRED`：联系管理员部署独立批准记录；`TRUSTED_APPROVAL_INVALID`：核对受保护目录、文件格式及实际审批信息。`AGENT_BROWSER_NOT_FOUND` / `CHROME_NOT_FOUND`：补齐已批准安装路径或 PATH；`CLI_VERSION_PROBE_FAILED`：检查已批准 CLI 版本探测兼容性。`WINDOWS_NODE22_REQUIRED`：使用已批准的 Windows Node 22.16+。`LOCAL_APPROVAL_REQUIRED`：内部批准对象异常，停止并提交脱敏错误。`NATIVE_DIGEST_MISMATCH`/`NATIVE_EXECUTABLE_DENIED`：停止，核对批准记录。`CLI_VERSION_MISMATCH`：核对批准版本，不能盲目改成任意输出。`CLI_EXIT_FAILED`/`CLI_OUTPUT_UNSUPPORTED`/`CLI_REJECTED`：候选 CLI 命令组合可能与内网版本不兼容，请提交脱敏能力缺口，禁止降级浏览器操作方式。超时/取消后检查隔离与资源清理。
