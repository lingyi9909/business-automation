# 新旧方案实际对比（V0.3.6-dev.m4 vs V0.3.7-lite）

## 0. 数据口径（必须先看）

- **流程步骤数 / 用户命令数**：按两套 SKILL 契约中要求执行的动作逐条计数，是静态可核对的。
- **CLI/耗时**：来自协议级端到端测试（native-CLI 协议替身驱动生产编译器、生产确定性执行器、生产结果校验器）。**不是真实浏览器或真实内网性能数据**，只用于说明两条路径的执行结构差异，不作为验收指标。
- 真实 agent-browser 与授权内网测试系统不在本容器内，无法在此产出真实浏览器数据；见 [acceptance.md](acceptance.md)。

## 1. 流程步骤数量

| 阶段 | M4 步骤 | V0.3.7-lite 步骤 | 减少 |
|------|---------|------------------|------|
| 首次探索 → 知识生效 | 探索生成资产、put 候选、record-exploration 封存报告、seal-exploration 生成 evidence、inspect-candidate 生成 Manifest、用户确认 digest、run --candidate 验证、impact 影响分析、promote 联合生效 ≈ **9 个程序环节** | 探索生成资产、put 候选、activate 验证即生效 = **3 个环节** | 移除 6 个环节 |
| 日常执行 | list、inspectStable、用户确认 digest、executeStable、结果校验 = **5 步** | discover/inspect（可选）、run = **1–2 步** | 减少 3–4 步 |
| 局部修正 | diagnose、show、局部探索、put、diff、impact、重新 seal evidence、候选验证、用户确认、promote ≈ **10 步** | diagnose、局部探索、put、activate = **4 步** | 减少约 6 步 |

用户需要手动执行的命令数：M4 首次探索约 **7 类**（含 record/seal/inspect/promote），lite 为 **2 类**（put + activate）；日常 M4 需确认 digest，lite 直接 run。

## 2. 用户操作复杂度

| 项目 | M4 | V0.3.7-lite |
|------|----|-------------|
| 是否需要用户确认候选摘要 | 是（confirmDigest） | 否，程序内部绑定编译计划 |
| 是否需要用户封存探索证据 | 是 | 否，不生成探索证据资产 |
| 是否需要用户处理双摘要 | 是（planDigest + admissionDigest） | 否 |
| 是否需要用户执行 promote | 是 | 否，验证成功自动生效 |
| 是否需要用户维护 Catalog | 是（generation/proof/evidence） | 否 |
| 共享知识变更 | 所有受影响业务都要重新验证才能 promote | 逐业务独立生效，未验证业务下次执行自动复验 |
| Skill 长度 | exploration 35 行 + v2-exploration 17 行 + management 12 行 + repair 13 行 + execution 26 行，含大量证据/摘要条款 | business-lite 42 行，3 条路径 |

## 3. 程序内部模型调用与证据副作用

| 项目 | M4 | V0.3.7-lite |
|------|----|-------------|
| 日常执行程序内部模型调用 | 0 | 0（测试实测 `modelCallsFromProgram: 0`）|
| 日常执行是否生成证据/Manifest/proof | 否（但日常 inspect 依赖已有 proof 链） | 否，且不依赖 proof 链 |
| 首次探索是否生成独立成功证明资产 | 是（experience proof） | 否 |
| 生效判据 | 完整证据链 + 用户确认 + 确定性验证 | 仅确定性验证成功 |

## 4. 协议级执行结构实测（非真实浏览器）

来自 `tests/business-knowledge-lite.test.mjs` 与采集脚本，同一最小 A/B 业务、同一协议替身：

| 场景 | 状态 | CLI 调用 | 回读 | 程序内部模型调用 | 程序耗时 |
|------|------|---------|------|------------------|----------|
| 首次 activate（验证即生效） | KNOWLEDGE_ACTIVATED | 418 | 3 | 0 | < 1s（协议替身） |
| 日常 run（A，第三次数据） | FORM_READY | 418 | 3 | 0 | < 0.1s（协议替身） |
| 局部修正后 activate | KNOWLEDGE_ACTIVATED | 418 | 3 | 0 | < 1s（协议替身） |

说明：CLI 调用数由协议替身的快照策略决定，不代表真实 agent-browser 的调用规模；真实性能须在内网 Windows 用同一 A/B 应用实测。这里的重点是：**日常执行不额外调用任何证据/确认类 CLI，不产生证据文件**。

## 5. 代码变化量

| 类别 | 文件 | 变化 |
|------|------|------|
| 新增核心 | `scripts/business-knowledge-lite.mjs` | +171 行 |
| 新增 CLI | `scripts/business-lite.mjs` | +31 行 |
| 新增 Skill/Command | `business-lite/SKILL.md`、`business-automate.md` | +48 行 |
| 新增测试 | `business-knowledge-lite.test.mjs`、`business-lite-fixture.mjs` | +213 行 |
| 修改存量 | `business-workspace.mjs`（+36/-2，抽出共享原子提交 + lite 索引）、`business-run.mjs`（+7，轻量路由）、`business-knowledge-repair.mjs`（+1/-1，导出分类函数）、`business-browser.md`（+4/-2） | +48/-5 |

没有删除 M4 核心文件：证据封存、Manifest、promote、Catalog 审批实现全部保留但不再位于新日常路径。

## 6. 结论

复杂度下降来自"减少真实执行环节与代码依赖"，不是把旧流程包一层命令：
- 首次探索从 9 个程序环节降到 3 个，日常从 5 步降到 1–2 步，修正从 10 步降到 4 步。
- 用户从"确认摘要 + 封存证据 + promote"降到"提供业务/需求/数据/登录信息"。
- 编译器、执行器、回读校验一套核心不变，业务准确性判据不变。
