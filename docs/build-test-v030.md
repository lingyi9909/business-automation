# V0.3.0 研发验证记录（待独立审核与真实业务试点）

基线 234554be86fd1df2e6ee9d5fda052a0632044a6d。用户确认 V0.2.3 已在内网完成主动登录、业务导航和资产沉淀。本轮目标为配置驱动 FORM_READY，不提交审批。真实探索生成的业务资产没有提供至外网开发环境；采用已有资产契约及脱敏模拟样例开发，首个真实业务仍须在内网适配，不将 DRAFT 自动视为可执行。

实际测试代码提交 de7dff0b071657bb402ef021c6749213c2b4202d，tree 32beb1ef65b92a1907c96ed0ad9fef35b0b1ba5f，与 Mac 独立测试工作树 commit 759f03d05e2043ca987f62bff684514577c799e7 完全一致。环境 Node v26.0.0 / OpenCode v2.3.0。没有调用真实私有模型、安装 agent-browser 或访问真实测试业务。

| 验证 | 实际结果 |
|---|---|
| Node 全量回归 | 250项，197通过，0失败，53平台跳过 |
| 资产契约、确定性执行、对比工具专项 | 52/52通过，0跳过 |
| 新增测试 | 24/24通过（runtime 22，compare 2） |
| OpenCode debug agents | 退出码0，发现 business-browser |
| business-run.mjs list/inspect/run | 子进程实测列表、配置摘要、无效 stdin、过期摘要拒绝，非 Windows 返回 WINDOWS_REQUIRED |
| 模拟 native CLI 端到端 | 自动登录、状态变化/文本倒计时、导航、联动、原生/自定义选项、复选/单选、日期时间、batch 回读、FORM_READY、明确退出 |
| 异常测试 | 未验证/配置缺失/确认不符、错误输入、失败/超时、身份变化、域外、歧义、批次不完整、回读不符及后续覆盖等停止 |
| V0.1.11 src/dist/examples、V0.2.2辅助程序、OpenCode权限配置 | Git diff 无改动 |
| Git diff --check（保留 Windows CMD CRLF） | 通过 |

本轮新增真实业务 runtime 独立复用 V0.1.11 已验证的 native JSON batch、定位、状态等待、读回策略；旧适配器刻意限定合成页，未解除或改动其实现。内部没有模型调用，模拟结果不是实际真实业务收益。公开 CLI 命令参考：https://agent-browser.dev/commands （具体内网安装版本仍须试点核对）。

当前限制：本地尚无真实资产及 Windows Node24/native CLI 实测；仅支持合同中已验证的角色名称、状态条件、声明式控件操作、同源登录；未知自定义日历、跨域/iframe、多标签、格式差异需针对实际证据适配。程序耗时和内外部模型计数分别记录，真实 A/B 尚未进行，整体耗时与实际外部模型调用未知。FORM_READY 成功保留浏览器供检查，退出另行调用；没有业务提交审批授权。一次用户确认具体资产摘要，不建设发布平台。不修改 Code-Harness，不合并 main。

详见 docs/opencode-v030.md、docs/runtime-contract-v030.md。
