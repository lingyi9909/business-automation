# M02-A 原生 CLI 实测操作手册（内网待执行）

在企业授权 Windows 测试机上运行，不连接真实业务系统，不使用生产账号。仅收集非敏感技术证据；内网地址、凭证、原始页面、帮助中可能出现的本地路径留在内网。不要把 `.local.json`、原始输出或截图提交公开仓库。

## 1. 版本和帮助（实际语法由本地版本确认）

在项目根目录，使用已批准 Node 22.16.0 及以上（含 24.x）。先运行 `node --version` 和 `./scripts/check-environment.ps1`（只发现命令）。向 IT/授权管理员取得 agent-browser 原生可执行文件的规范绝对路径及**独立批准记录中的** SHA-256。不得把未知程序自行计算的哈希当作批准凭证；不支持的启动包装器需另行评审。本版 Windows 只探测原生 `agent-browser.exe`，Linux/macOS 只探测原生名 `agent-browser`；不要绕过文件名或摘要校验。

将实际批准路径及摘要填入 PowerShell 变量（下列值是占位符，必须替换）：

```powershell
$approvedPath = 'C:\approved-tools\agent-browser.exe'
$approvedSha256 = '替换为独立批准记录中的64位小写十六进制摘要'
$policy = Join-Path (Get-Location).Path 'native-approval.local.json'
$record = @{ path = $approvedPath; sha256 = $approvedSha256 } | ConvertTo-Json -Compress
[System.IO.File]::WriteAllText($policy, $record, [System.Text.UTF8Encoding]::new($false))
node scripts/native-preflight.mjs $policy
```

只在批准的隔离测试环境执行。该工具固定先运行 `--version`，成功后运行 `--help`；每次最多5秒、输出上限64 KiB（现有探测限制），错误即停。`PROBED` 不是能力通过。报告包含帮助原文，仅限本地。命令退出码须检查；失败时不要自动重试、使用 JS、改用其他浏览器工具或降低安全约束。若批准程序或版本不能探测，保留错误类别，提交缺口。

## 2. 启动无业务副作用的测试页

在另一 PowerShell 窗口运行：

```powershell
node scripts/native-fixture-server.mjs
```

程序仅监听 127.0.0.1 的临时端口，输出实际 `/form.html` 地址。不接受启动参数；仅 GET/HEAD 固定三页，无提交接口、无脚本、无自动保存、无数据持久化；CSP 禁止脚本、连接和表单提交。结束后 Ctrl+C 关闭。它不是项目部署服务，不是浏览器控制通道。

页面 A：业务编号、名称、类型、可选备注；页面 B：相同标题、不同区域标识；重复页面：两个同名业务编号。页面间仅静态链接。人工测试前确认独立测试 Chrome 会话及网络范围。不得复用日常登录的 Chrome，也不得通过 DOM、CDP、eval 或其他工具测试浏览器。

## 3. 逐项填写能力矩阵

按实际 `--help` 确认每项原生命令及参数用法，再由授权人员运行；本版不自动生成或执行未经验证的页面命令。下面只给验证动作和验收条件，不猜测 CLI 拼写。对每项记 `PASS / FAIL / UNSUPPORTED / NOT_RUN`，附实际版本、经脱敏的语法、退出码、次数、耗时及断言结果。不要写出真实路径、业务字段或原始快照。

| ID | 能力/验证动作 | 通过证据 | 当前状态 |
|---|---|---|---|
| A01 | 实际版本与帮助 | 实际版本号、批准来源、帮助退出码 | NOT_RUN |
| A02 | 命名独立会话打开测试页 A | 实际原生语法、会话 ID、退出码 | NOT_RUN |
| A03 | 原生 snapshot 普通/精简/结构化 | 支持选项、结构、字段值是否同一快照 | NOT_RUN |
| A04 | 原生 find/语义定位、唯一性 | 页面 A 唯一、重复页面必须识别歧义 | NOT_RUN |
| A05 | 原生 fill/select | 合成编号、名称、选择；原生退出码及精确回读 | NOT_RUN |
| A06 | 原生 click 导航链接、页面 B | 相同标题不同标识识别，旧页面引用不得误操作 | NOT_RUN |
| A07 | 原生读实际字段值 | 空字符串、中文、select 实际值与显示文本区分 | NOT_RUN |
| A08 | 原生 wait 条件及超时 | 条件命中与未命中退出状态，耗时 | NOT_RUN |
| A09 | 原生 batch、失败停止 | 中间故意失败，后续字段保持原值；无提交/审批 | NOT_RUN |
| A10 | 动态引用生命周期 | 重复快照、刷新、导航、引用失效及重用行为 | NOT_RUN |
| A11 | 原子快照/confirm/动作时 scope | 实际原生命令能否保证三个强契约；不能则明确缺口 | NOT_RUN |
| A12 | Windows 参数数组、PowerShell 转义 | 精确回读中文、空格、引号、`@eN`、反斜线、前导横线、空值；不支持则拒绝 | NOT_RUN |
| A13 | 错误退出状态和 JSON 解析 | 不存在/重复定位、无效参数、输出异常时停止 | NOT_RUN |
| A14 | 单次超时、取消及资源释放 | CLI、daemon、浏览器在途动作、进程树、晚到写入；清理未知则隔离 | NOT_RUN |
| A15 | HTTPS 证书 | 授权测试环境企业 CA 正常；错误证书默认拒绝；若有例外需审核 | NOT_RUN |
| A16 | Chrome 会话复用隔离 | 两会话不同合成值，重新执行/跨节点不串会话 | NOT_RUN |
| A17 | TeamAI Command 本地程序 | 同主机、运行身份、固定 JSON 输出、失败退出 | NOT_RUN |
| A18 | TeamAI 输入输出与会话传递 | 两节点传递合成 taskId/session，复用已核验会话 | NOT_RUN |
| A19 | 无旁路、无外网、运行权限 | 审核可执行文件批准、ACL、受控入口及实际限制；禁用 eval 等 | NOT_RUN |

合成特殊字符测试仅验证正确传值，使用无业务副作用页面；若实际版本无法安全处理前导横线或空值，应记录不支持而非绕过。读取多字段及确认页面需要验证时序保证，不能将不同命令的独立结果拼接后冒充原子快照。

## 4. 交回脱敏证据

将 `docs/m02-capability-report.template.json` 复制为本地 `m02-capability.local.json`，填写各 ID。语法只记选项、命令和合成占位符，实际路径与会话标识可匿名化；`actualVersion` 只填版本字符串。未运行填 NOT_RUN，不支持填 UNSUPPORTED。对 A11、A14 不确定的能力保持 FAIL 或 NOT_RUN，不能推定支持。将脱敏后的矩阵交给研发，必要时提供内部留存证据的编号或复核方式。任何真实 Browser Adapter 接口调整先评审，不使用其他浏览器操作通道。
