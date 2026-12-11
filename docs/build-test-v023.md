# V0.2.3 研发验证记录（待独立复审及真实内网验收）

基线 8286b1053e4093f48974278baa955b89d24f8fd2，用户确认 V0.2.2 已通过代码复审，要求简化首次智能探索。本轮默认路径改为 OpenCode Agent 正常 Shell 直接调用 agent-browser；旧辅助程序仍可选。没有新增运行依赖或服务。

实际测试提交 df372c7094e7e125536e4eb5b8cdfdd86fe42772，tree a2b242159a53877e636053999112dee797abedce，与授权 Mac 本地测试 commit 659cbe36bd3112be63b842ca273fd43eb35b89a9 的 Git tree 完全一致。测试环境 Node v26.0.0、OpenCode v2.3.0；在独立临时工作树内进行，没有调用真实模型、输入真实凭证或访问真实业务系统。

| 验证 | 结果 |
|---|---|
| node --test tests/business-project.test.mjs | 28/28 通过，0失败、0跳过 |
| node --test tests/*.test.mjs | 226项，173通过、0失败、53平台跳过 |
| 相比上一版本新增 | 4项测试，全部通过；旧权限测试调整为当前约定 |
| opencode debug agents | 退出码0，实际发现 business-browser；有效权限包含 shell:* allow、read/glob/grep:* allow、edit:business-assets/local/** allow；无 Agent 级旧白名单覆盖 |
| node scripts/business-project.mjs status | 0.2.3 / DIRECT_NATIVE_CLI / AGENT_GUIDED / OPTIONAL / executionAuthorized:false |
| git diff --check（保留 Windows CMD CRLF） | 通过 |
| src、dist、examples 及旧探索/登录辅助程序 | 无改动 |

专项覆盖无 config 目录情况下 scaffold/validate、系统共享 LOGIN.md 跨业务复用、旧系统草稿兼容、草稿头校验、原生 CLI 默认流程及权限配置。直接模式的登录、回读、停止、资产生成等由模型按 Skill 指导执行，未宣称由辅助程序强制执行。V0.2.2 辅助程序及 R29–R31 程序测试仍保留并参与回归。

当前 Mac 无 agent-browser 可执行命令；真实 Windows Node24、内网 OpenCode、私有模型直接调用 CLI、实际验证码状态、表单与资产质量尚待内网试点。未重跑历史真实性能测试或扩大权限专项。凭证直接输入私有模型会话可能留存在 OpenCode/工具/系统历史，项目不主动保存到资产；Shell 权限不是 OS 沙箱。真实业务提交、审批、发布及日常执行仍禁用，不修改 Code-Harness，不合并 main。

使用指南：docs/opencode-v023.md。旧版本文档仅作为历史记录或可选辅助路径参考。
