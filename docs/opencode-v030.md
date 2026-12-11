# V0.3.0 / V0.3.1 内网使用与真实试点指南

适用原有 Windows / Node 24 / OpenCode V2 / 私有模型 / agent-browser.exe / Chrome。无新增运行依赖或本地凭证文件，不改 Code-Harness。原 V0.2.3 /business-explore 原样可用，V0.1.11 合成执行器保持不变。仅本轮授权测试表单准备，不提交、不审批、不正式执行。

## V0.3.1 定向整改说明
使用方式、stdin 参数、一次确认及 FORM_READY 终点均不变。仅针对 R32—R34：
- 实际验证码按钮改名时，在内网 login-plan.json 的 captchaReady 配置经验证的 namePattern，并保留实际状态条件；原固定名称配置无需迁移。
- 导航阶段的动作定位在来源页面，等待与回读定位只需写入目标页面；无需重复配置来源页面。
- datetime 严格采用 YYYY-MM-DDTHH:mm 或 YYYY-MM-DDTHH:mm:ss，非法值在浏览器启动前拒绝。
配置内容修改后重新 inspect，并由用户确认新摘要；没有实际观察证据不要猜测。详见 runtime-contract-v030.md。

## 第一步：复用内网真实资产

将原 V0.2.3 工作目录中的 business-assets/local/systems 和 business-assets/local/businesses 复制到新版项目同名目录。不要把这些目录上传外网或 Git；不要复制旧凭证配置、报告原文或会话文件。新项目解压后在根目录启动 OpenCode：

    run-windows-opencode.cmd

Agent 可以用以下命令查看本地业务并检查匹配配置：

    node scripts/business-run.mjs list
    node scripts/business-run.mjs inspect <systemId> <businessId>

inspect 返回 READY_FOR_USER_CONFIRMATION 才表示具备候选结构、字段及必要步骤。若 CONFIG_INCOMPLETE / DRAFT_REFERENCE_INVALID 等，查看 detail/错误并根据已有真实探索证据本地适配，参考 runtime-contract-v030.md 和 fixtures/v030/pilot-assets.mjs。样例只用于脱敏模拟开发，不是你的真实资产，不要照搬已验证标记。配置不能自动将未知项改为 VERIFIED。

## 第二步：对话执行

在公司内网 OpenCode 输入 /business-execute，然后直接描述：

    测试系统地址：<测试地址>
    用户名：<测试账号>
    密码：<本次测试密码>
    固定验证码：<固定验证码>
    可观察身份：<如果页面显示值与用户名不同则给出>
    业务目标：<已有探索资产对应的业务>
    业务数据：<各字段值>
    仅准备测试表单，完成回读，不提交、不审批。

Agent 匹配本地已有资产、提取参数并运行 inspect，向你展示业务、配置 digest 和执行范围。首次使用或配置改动时，你需确认这个具体配置摘要来自实际验证且无持久副作用；无需复杂审批平台、发布系统、按钮白名单或逐字段确认。已明确确认的同一摘要和范围不重复询问。未知配置不要直接执行。

Windows PowerShell 示例（以下全为虚构占位值；Agent 根据真实 inspect 结果替换，一次性传参，不写文件）：

    $oldEncoding = $OutputEncoding
    try {
      $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
      @'
    {"environment":"test","address":"https://test.invalid/login","credentials":{"username":"TEST_USER","password":"TEST_PASSWORD","captcha":"TEST_CODE","expectedIdentity":"TEST_USER"},"businessData":{"name":"SYNTHETIC-A"},"confirmDigest":"REPLACE_WITH_USER_CONFIRMED_DIGEST"}
    '@ | node scripts/business-run.mjs run system-a business-a
    } finally {
      $OutputEncoding = $oldEncoding
    }

实际 JSON 必须安全序列化成一行（换行、引号等使用 JSON 转义）；PowerShell here-string 的起止标记应单独占行、无缩进。不要用字符串插值执行用户输入，不写临时凭证文件。程序通过 stdin 获取地址及凭证，通过 native batch JSON stdin 填写登录凭证；子进程 argv 不含用户名、密码、验证码。私有模型会话、OpenCode Shell 工具记录、daemon 及系统仍可能有痕迹，不能声称绝对不留痕，仅使用授权测试账号。

## 第三步：查看结果

正常路径由执行器完成自动登录、验证码初始化检查、导航、分阶段字段填写、动态等待、批量回读和最终检查。执行器内部不调用模型；Agent 不接管运行中的浏览器。最终状态 FORM_READY，独立浏览器会话保留供你确认字段。禁止真实保存、提交、审批。报告含 taskId、session、配置摘要、登录/导航、已完成阶段、字段回读、未执行/未完成步骤、诊断及性能指标。STOPPED 时不自动重试；若配置不足，可另行 /business-explore 修正并重新确认，不自动再次执行。Shell 超时或执行结果未知时也停止，不启动第二个任务；先核对原会话。程序最多10分钟，调用端如支持应给足超时。

仅用户明确要求退出，且 inspect 显示 logoutAvailable=true 时，使用同一地址、确认摘要、报告 session 及 expectedIdentity 通过 stdin 调用：

    node scripts/business-run.mjs logout <systemId> <businessId>

stdin 字段：environment=test、address、confirmDigest、session、expectedIdentity（不需要密码和业务数据）。退出成功 LOGGED_OUT 并关闭独立 session。未验证退出配置或未知结果，提示人工关闭专用浏览器；不要点击业务提交。旧 business-project.mjs execute 和 dist/cli.js execute/resume/verify-release 正式执行门禁仍禁用。

## 第四步：真实 A/B 对比

同一个真实测试业务、相同数据、相近网络和机器环境，分别以独立新会话运行 A（V0.2.3 Agent 自主探索/操作）及 B（V0.3.0 已验证配置的确定性执行）。两边以表单准备、回读一致、未提交为终点；不要用 B 的首次资产适配时间混入成熟正常路径，首次适配成本可另记。人工计时从发出业务请求到最终 FORM_READY 报告；分别记录模型服务实际调用计数（若不可观测为 null）、CLI、Snapshot、Batch、程序执行耗时（A 若无法分离为 null）和用户整体耗时。B 程序报告内部模型调用0不等于整个 Agent 调用次数0。若失败，不作提效结论。建议重复至少3次并记录原始配对值及中位数。

记录表：

| 指标 | A: V0.2.3 | B: V0.3.0 |
|---|---|---|
| 真实测试业务与相同输入 | 待填 | 待填 |
| 结果 FORM_READY | 待测 | 待测 |
| 外部模型调用次数 | UNKNOWN | UNKNOWN |
| CLI 调用次数 | UNKNOWN | 程序报告 |
| Snapshot 次数 | UNKNOWN | 程序报告 |
| Batch 次数 | UNKNOWN | 程序报告 |
| 内部模型调用次数 | 不适用 | 0 |
| 程序耗时(ms) | UNKNOWN | 程序报告 |
| 用户侧整体耗时(ms) | 待测 | 待测 |

可将实际测量结果（不包含真实业务值、凭证或地址）以 JSON stdin 传给 node scripts/business-compare.mjs，格式：
- sameBusiness、sameInput、comparableEnvironment、realTestBusiness 均为 true（实际确认才填）。
- a.mode="V0.2.3_AGENT"，b.mode="V0.3.0_RUNTIME"，两者 status="FORM_READY"；b.modelCallsFromProgram=0。
- a/b 的 modelCalls、cliCalls、snapshots、batches、programElapsedMs、userElapsedMs 为实际测量数字或 null。
- 输出各指标降幅和整体 speedup，未知指标维持 null。不允许将历史合成数据当作真实业务结果。

真实 Windows/Node24/agent-browser 版本协议、真实业务资产适配、私有模型选择资产和实际速度需要内网验收。本开发候选基于脱敏模拟，不宣称已经完成真实业务或测得真实提效。
