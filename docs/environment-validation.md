# M01 环境验证（部分完成，未通过门禁）

| 能力 | 当前结果 |
|---|---|
| Node.js | Linux 开发容器 v22.16.0，已实际运行 |
| TypeScript | 5.8.3，已编译 |
| Chromium | 开发容器存在，未用于真实测试 |
| Windows/PowerShell | 当前不可访问，待验证 |
| agent-browser | 当前容器未找到，实际内网版本、命令语法、输出格式待验证 |
| TeamAI | 无内网访问，Command、状态、人工节点待验证 |
| OpenCode | 当前容器未找到，实际内网权限隔离和配置待验证 |
| 私有模型 | 未连接，Provider、性能、调用统计待验证 |
| 真实业务系统 | 未接入，无法开展真实业务测试 |

## 内网验证步骤
1. 记录已批准的实际版本，执行版本探测脚本；核对 agent-browser 的 help、snapshot、wait、batch、find 的实际帮助，保存脱敏输出。
2. 使用专用测试账号和独立测试浏览器验证命名会话隔离、跨 Command 复用、定位唯一性、表单回读、超时及退出状态、动态引用生命周期；验证代理及证书策略。
3. TeamAI 建立最小 Command 工作流，输入 JSON，执行无副作用程序，检查返回值、节点参数、人工确认及中断恢复；确认任务是否在同一主机执行。
4. OpenCode 在隔离工作目录验证工具白名单、非必要 MCP、外网请求限制与 Agent 启动能力。
5. 在授权测试业务建立 A/B/C 基线，人工等待分开；不得将模拟耗时充作内网基线。

结论：M01 CONDITIONAL PASS 不成立；关键环境仍待验证。M02 仅并行开发与验证不依赖内网语法的可移植核心，不将后续依赖阶段标记完成。

## 第一轮整改补充
Linux 开发容器使用 Node 22.16.0 和已有 npm 缓存，按 lockfile 离线安装、类型检查、独立构建比对和测试。PowerShell 探测脚本调整为仅发现命令，避免从 PATH 执行未批准程序。实际版本与命令帮助仍由内网授权人员使用已批准的绝对路径核验。真实 Browser Adapter 的会话、原子快照、页面身份、动态引用有效期、取消、进程树终止及 Windows ACL 均待验证；签名验证示例不等于部署安全通过。

## 第二轮整改补充（M01 仍未通过）

本地仅验证 Linux / Node 22.16.0 与锁定依赖编译测试；本轮再次检查，agent-browser、opencode、PowerShell 未在当前 PATH 找到，Chromium 存在但未用于集成测试。内网版本及性能仍无证据。请在授权 Windows 测试机按 `docs/m01-validation-checklist.md` 采集脱敏结果，不要将真实业务地址、页面快照、账号或凭证上传公开仓库。

## V0.1.3 / T15 准备阶段

当前 Linux 开发环境 Node 22.16.0、npm 10.9.2、TypeScript 5.8.3 可用；agent-browser、OpenCode、PowerShell 未找到；Chromium 存在但未用于自动化（T15 不允许绕开 agent-browser）。没有企业内网、TeamAI 或私有模型访问权限。M02-A 实际内网命令矩阵全部 NOT_RUN。npm 缓存缺少锁定依赖，npm ci --offline 失败；本次使用开发环境已预装的精确版本依赖（TypeScript 5.8.3、@types/node 22.19.7、undici-types 6.21.0），没有变更锁定依赖或下载依赖；不能宣称本轮锁文件离线安装或 tarball 完整性已通过。详见实际日志。

已交付固定 version/help 探测、T15 拒绝测试、无副作用静态测试页及19项内网能力矩阵；真实 adapter 接口调整需在原子快照、动作时 scope、取消语义等证据取得后评审。正式入口继续禁用。
