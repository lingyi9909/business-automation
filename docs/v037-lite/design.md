# V0.3.7-lite 轻量化知识生命周期设计说明

## 1. 设计目标与边界

目标：好用、快速、稳定、易维护的内网智能 UI 自动化工具，不是知识审计平台。
本轮所有决策围绕：降低模型调用成本、提高业务执行效率、简化新业务接入、减少用户操作。

保留的核心能力（不动 M4 已验收实现）：
- 公共登录、退出、导航知识；页面/通用组件/业务知识分层。
- V2 结构化知识与知识编译器（`business-knowledge.mjs` / `business-knowledge-compile.mjs`）。
- 确定性执行器（`business-runtime.mjs`），控件定位、异步联动、最终回读、业务准确性校验。
- 异常诊断与局部修正（`business-knowledge-repair.mjs`）。
- 基础结构、引用、业务范围与语义校验；本地保存、版本备份与恢复。

从新日常路径移除的强制依赖（M4 实现保留给历史兼容）：
- 人工确认候选摘要（confirmDigest 对用户不可见）。
- 多层 Manifest 与双摘要（admissionDigest / planDigest 双轨）。
- 探索证据独立封存（`record-exploration` / `seal-exploration`）。
- 观察指纹防伪、逐条 CLI 序号证据关联。
- 独立成功证明资产（experience/proof）+ Catalog 联合生效（promote 要求所有受影响业务都提供 proof）。

明确不做：不换 agent-browser、不引入 Playwright、不重设计编译器与执行器、不进入 M5。

## 2. 三条收敛后的路径

### 首次探索：自主探索 → 生成知识 → 确定性验证 → 自动保存生效
`liteActivate(system, business, {selection, request})`：
1. `resolveKnowledge` 做格式、引用、语义、范围校验。
2. `compileKnowledge` 生成 V2 执行计划。
3. `runBusiness` 用真实 agent-browser 原生 CLI 执行登录/导航/填写/联动/回读。
4. `checkDeterministicSuccess` 校验实际字段值、联动结果、页面终态、阶段完整性与零模型调用。
5. 只在全部成功后，原子更新 catalog.active 与 lite 索引（自动生效），失败保留原有效知识。

唯一有效性判据是第 4 步的实际执行结果，不是模型声明，也不是证据文件。

### 日常执行：识别业务 → 加载知识 → 编译计划 → 确定性执行 → 结果验证
`liteRun`：从 lite 索引加载已验证闭包 → 编译 → 确定性执行 → 结果校验。
无证据生成、无 Manifest、无 confirmDigest、无模型调用、无 Agent 接管。

### 局部修正：执行失败 → 精确诊断 → 局部探索 → 最小修改 → 确定性验证 → 自动生效
`liteDiagnose` 从 STOPPED 报告映射失败阶段到精确页面/字段/组件；Agent 只做局部探索与新 revision；
`activate` 对受影响业务逐个验证生效。

## 3. 共享知识处理（关键取舍）

M4 用 `promote` 要求"所有受影响业务都提供 proof"才能生效，导致一个公共组件变化要所有业务同时验证。
轻量方案改为逐业务独立生效：

- 每个业务在 `lite.json` 保存自己的精确闭包（`refs`），执行时始终按自己的闭包加载，不受 catalog.active 其他指针影响。
- 公共知识出现新 revision 时，只对本次验证成功的业务切换；其他引用旧 revision 的业务标记 `pending=true` 并记录 `pendingUpgrade`，**仍用旧版本正常运行**。
- 这些业务下次执行时用新版本执行，本次执行本身就是复验：成功则清除 pending、写入新闭包；失败则保留旧闭包与 pending，不强制切换。
- 不需要联合审批，不要求所有业务同时验证，也不存在"未验证就被迫升级"。

这满足任务书 T04 的四条要求，同时避免了复杂的依赖图与联合生效引擎。

## 4. 生效写入的原子性

`business-workspace.mjs` 抽出 `commitCatalogLocked`，M4 的 `updateCatalog` 与轻量的 `updateLite` 共用同一套：
- 单写入者目录锁（`.maintenance-lock`）。
- 候选字节先原子落到不可变 revision 稳定路径，再切换 catalog.active。
- catalog-history 保存上一代目录，失败只留下无引用的历史，不会留下半生效目录。
- lite.json 用同样的原子写（临时文件 + fsync + rename）。

差异：`updateLite` 不写 verifiedBusinesses / proof / manifest / experience，不校验证明链。

## 5. 为什么不是"加一层命令包装"

- 没有复用 M4 的 record/seal/inspect/promote 再包一层；那些环节在轻量路径中根本不执行。
- 轻量路径直接调用编译器、执行器、结果校验器，减少的是真实执行环节与代码依赖。
- 从用户视角，首次探索只需要一次 `activate`，日常只需要一次 `run`，修正只需要 `diagnose + activate`。
- 从程序视角，日常执行不写任何证据/Manifest/proof，不产生独立成功证明资产。

## 6. 已知取舍

- 轻量索引是独立于 M4 catalog 的轻量结构（每业务精确闭包 + pending），这是实现"未验证业务不被强制切换"的最小必要信息，不是新的审计框架。
- 仍保留 M4 全部文件与命令作为兼容路径；长期收敛可在后续阶段删除重复入口，但本轮不删除，避免破坏已验收基线。
- 真实内网 A/B 运行需在有 agent-browser 与授权测试系统的 Windows 环境完成；本轮在无该环境的容器中只能做协议级端到端验证，详见 acceptance.md。
