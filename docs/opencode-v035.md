# V0.3.5 内网运行兼容指南

继承 [V0.3.4 使用指南](opencode-v034.md) 与 [资产配置契约](runtime-contract-v034.md)。无需重建或完整重新探索已验证业务资产。本轮仅 R48—R50，不改既有组件能力。

## R48 自签名 HTTPS

正常启动 run-windows-opencode.cmd，node scripts/business-project.mjs status 应为 0.3.5。按现有 list/inspect/run 流程，用户提供授权测试地址、凭证、业务数据和确认摘要。HTTPS 默认首次启动独立 session 时传 --ignore-https-errors；后续命令只复用该 session。普通 HTTP 不传。若已安装可信内网 CA 且需维持证书验证，在原 stdin JSON 中增加可选字段 "ignoreHttpsErrors":false；缺省保持测试环境兼容。该字段不是业务字段、不是资产内容，不改变资产 digest。仅接受布尔值。报告 httpsCertificateMode = IGNORE_TEST_CERTIFICATE_ERRORS / VERIFY / NOT_APPLICABLE。忽略证书错误并不意味着证书已验证可信；仅用于授权测试环境。不会修改系统证书库、Chrome 全局安全配置。

探索/Agent 登录采用相同策略：HTTPS 测试默认 agent-browser --session <session> --headed --ignore-https-errors open '<测试地址>'；严格验证及 HTTP 省略该参数；后续复用同 session。先确认当前 CLI help 支持该参数。HTTPS_CERTIFICATE_ERROR 表示原生 open 返回明确证书错误，其他原生错误维持原诊断，不输出可能含敏感数据的原始 stderr。严格校验失败不自动降级，不盲目重试。

## R49 Select Enter 与 Drawer

已有定向作用域机制保持不变。搜索/键盘选择必须确认实际活动选项及目标 focus；优先采用经探索实际验证的可视 option click。若 Enter 后 Drawer 消失，停止并保留失败证据，不回退全页、不自动重建表单。仅对异常字段局部验证点击策略并更新资产：若已验证真实 optionCss 点击可选中、联动和最终回读一致，则移除 dynamic.strategy:keyboard，保留其他已验证字段、关联和回读配置。重新 validate/inspect，用户确认新摘要再运行。未验证策略不得写为 VERIFIED。

## R50 结果汇总

原始执行器 JSON 原样保留。确定性运行返回 status、executionMode=DETERMINISTIC、deterministicStatus、finalBusinessStatus、deterministicCliCalls、agentCliCalls=0、agentStatus=NOT_RUN，外部/总体模型及耗时未知时 UNKNOWN。停止前置检查也返回对应字段。runBusiness 报告不被后续 Agent 操作改写。

若用户明确授权在停止后另行 Agent 操作，先核对独立会话清理，再记录 Agent 独立证据；不接管尚在运行的程序。使用 stdin JSON 调用 node scripts/business-report.mjs（仅汇总，不调用浏览器/模型）：
- deterministicReport: 原始 JSON（或 null）
- agentReport: 独立脱敏 JSON（或 null），status 只能 FORM_READY/STOPPED/UNKNOWN；cliCalls/elapsedMs/modelCalls 与实际回读证据，有可靠观测才填
- totalModelCalls / totalElapsedMs: 全任务可可靠观测值，否则省略或 UNKNOWN

仅程序为 DETERMINISTIC，仅 Agent 为 AGENT，两阶段为 HYBRID。分别显示 deterministicStatus、agentStatus、finalBusinessStatus、两个阶段的 CLI/耗时/模型计数；原始两个报告完整嵌入，独立保留。混合业务 FORM_READY 仍不能代替确定性验收。无需统计平台。不得传入凭证或原始敏感快照。

## 测试复现

测试应用仍使用真实 Ant Design 5.27.6；React 等测试依赖独立于内网运行依赖。在有实际 CLI 与测试依赖的测试机，使用 OpenSSL 生成临时自签名 localhost 证书（SAN localhost/127.0.0.1），设置 BA_ANT_TLS_CERT、BA_ANT_TLS_KEY 为实际文件路径，BA_V033_NATIVE_CLI 为 CLI 路径，BA_V034_SCOPED=1。运行 node --test tests/business-runtime-v033-native.test.mjs；两组完整链路。BA_V035_STRICT=1 时只运行 --test-name-pattern='business 0'，预期证书拒绝。清除 TLS/strict 环境变量再运行 HTTP 回归。证书和私钥只用于本地测试，勿提交仓库。

BA_V034_NATIVE_CLI 启用 tests/business-runtime-v034-negative.test.mjs（含 Enter 关闭 Drawer 故障注入）；BA_V032_NATIVE_CLI 启用历史原生测试。BA_V035_TRUSTED_CLI 与 BA_V035_TRUSTED_URL=https://example.com/ 启用真实可信 HTTPS 只读访问探针，需要外网，不用于内网执行。默认 node --test --test-concurrency=1 tests/*.test.mjs；原生专项串行，避免桌面焦点争抢。Windows Node24、实际内网证书及真实业务仍须用户现场复验。
