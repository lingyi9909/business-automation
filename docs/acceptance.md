# 当前验收边界

PR #1 第三轮独立审核 PASS 仅限 V0.1.2 确定性执行器模拟原型。V0.1.3 是 T15 / M02-A 开发准备提交，须另行审核。

| 里程碑 | 状态 | 说明 |
|---|---|---|
| M01 | 待内网验证 | 未取得实际环境与性能证据 |
| M02 模拟原型 | V0.1.2 已独立审核 PASS | V0.1.3 回归待独立复核 |
| M02-A | 验证工具及矩阵就绪，实测阻塞 | 当前没有 agent-browser，内网无访问权限 |
| M02-B | 执行边界和接口评审准备 | 真实 AgentBrowserAdapter 未实现；待能力证据和契约评审 |
| M02-C | 合成静态测试夹具就绪 | 未开展真实浏览器测试 |
| M03–M06 | 未开始 | 不进入依赖阶段、不开放真实业务写入 |

真实 Execute Mode、提交和审批仍关闭；不合并 main，不宣称完整 M02 通过。实际日志见 `docs/build-test-native-preparation.log`，测试平台及待验证事项见 README、`docs/t15-native-cli.md` 和 `docs/m02-native-validation.md`。

## V0.1.4 候选适配器

已提供仅固定合成页的 AgentBrowserAdapter 候选及测试入口，未改变 Mock 强原子契约；详见 docs/m02-adapter-candidate.md。用户已确认基础 CLI 命令可用，未取得实际版本和结构化证据。无真实 agent-browser 实测，M02-A/B/C 仍待内网及独立审核，完整 M02 未通过。
