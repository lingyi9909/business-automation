# 当前验收边界

PR #1 第一轮审核结果 FAIL。本次仅研发整改提交，是否通过由独立审核人员决定。

| 里程碑 | 状态 | 说明 |
|---|---|---|
| M01 | 待内网验证 | 未测内网 TeamAI/OpenCode/agent-browser/私有模型性能 |
| M02 | 整改原型待复审 | 57 项开发侧测试通过，实际 Adapter 和真实页面能力未完成 |
| M03–M06 | 未开始 | 不进入依赖阶段，不允许真实写入 |

复审请使用 `npm ci --offline --cache <approved-cache> --ignore-scripts --no-audit --no-fund`、`npm run typecheck`、`npm run verify-build`、`npm test`、`npm run demo`。完整证据见 `docs/build-test-r1.log`。模拟测试、Linux 子进程测试夹具及配置签名测试不证明 Windows、真实浏览器、权限隔离或真实业务安全。
