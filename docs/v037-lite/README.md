# Business Automation V0.3.7-lite 独立实验分支

分支：`experiment/knowledge-lifecycle-lite`，基线：`277565c1403988d98116833e56518545ffa017a7`（V0.3.6-dev.m4 已验收）。
本轮**不合并**正式研发分支，不进入 M5，不移除 M4 已验收能力。

## 一句话结论

把知识生命周期从"证据/摘要/审批/联合生效"收敛为"**确定性验证成功即自动生效**"：
编译器、确定性执行器、最终回读校验一套核心不动；只重写了准入与生效编排层。
用户只提供业务、需求、数据、登录信息；系统自动判断首次探索、日常执行、局部修正。

## 交付清单

| # | 要求 | 位置 |
|---|------|------|
| 1 | 独立分支与实验性 Commit | 本分支 `experiment/knowledge-lifecycle-lite` |
| 2 | 轻量化设计说明 | [design.md](design.md) |
| 3 | 新旧方案实际对比 | [comparison.md](comparison.md) |
| 4 | A/B 运行与局部修正结果 | [acceptance.md](acceptance.md) |
| 5 | Windows 内网部署与使用 | [windows-deployment.md](windows-deployment.md) |
| 6 | 遗留问题与下一步 | [remaining-work.md](remaining-work.md) |

## 代码落点

- 轻量生命周期核心：`scripts/business-knowledge-lite.mjs`
- 轻量 CLI：`scripts/business-lite.mjs`（`version/status/discover/inspect/activate/run/diagnose/impact/diff`）
- workspace 原子激活原语：`scripts/business-workspace.mjs` 的 `readLite/updateLite/commitCatalogLocked`
- 日常执行接入：`scripts/business-run.mjs` 对轻量生效业务直接走 `liteInspect/liteRun`
- Agent/Skill：`.opencode/skills/business-lite/SKILL.md`、`.opencode/commands/business-automate.md`
- 定向测试：`tests/business-knowledge-lite.test.mjs`、`tests/business-lite-fixture.mjs`

## 快速开始（内网 Windows）

```powershell
node scripts/business-lite.mjs version
node scripts/business-project.mjs workspace init
node scripts/business-project.mjs knowledge init-system <systemId>

# 首次探索：Agent 生成候选资产后
type request.json | node scripts/business-lite.mjs activate <systemId> <businessId> <selection.json>

# 日常执行
type request.json | node scripts/business-lite.mjs run <systemId> <businessId>
```

详见 [windows-deployment.md](windows-deployment.md)。
