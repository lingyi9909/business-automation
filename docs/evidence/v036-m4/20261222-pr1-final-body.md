## Business Automation V0.3.6-dev.m4 — R69/R70 最终整改完成，M4 研发闭环交付（待最终独立验收）

最终 Commit：`0dff7922aa928e129f7856d4a604b27aecf9e0ec`
Git Tree：`15b75387dc2207970521af46543711e1fa680062`
研发分支：`feature/m02-deterministic-runner`（已推送，与远端一致）
编译语义：v2-m4.1

本分支相对上一审核基线 `fb322447ff76b1ec33889d6badd7192b5523621d` 包含 R66–R70 全部真实研发闭环与独立审核整改。以下为最新状态，历史 WIP 说明保留在下方，不覆盖。

### R69 最后一次定向整改：观察规范化比较（已完成）
- 修复两个规范化绕过：仅颠倒 fieldResults/stageResults 排列顺序、或仅虚增声明的 cliCalls 总次数，均曾可把旧观察证据重新关联到新知识修订。
- normalizeResults() 对每个结果项取规范哈希后排序，使数组顺序成为纯展示信息；observationContentFingerprint 移除 cliCalls。含 observedAt/cliCalls 的精确 observationFingerprint 保留用于字节级绑定。
- 两项审核复现用例均被 KNOWLEDGE_EVIDENCE_REASSOCIATED 拒绝；历史证据兼容、重复封存幂等、不可变资产、真实新观察与合法历史复用均保留；未重新探索 A/B，未改确定性执行器。

### R69 探索证据精确关联（独立审核 P1 整改，已完成）
- 新增 `observationFingerprint`（绑定精确观察字节）与 `observationContentFingerprint`（不含 `observedAt`，用于重关联检测）；新增错误码 `KNOWLEDGE_EVIDENCE_REASSOCIATED`。未变化知识继续复用历史有效证据；仅改摘要/知识引用/覆盖范围不能获得准入；仅改时间戳不能把旧观察改绑到新修订。
- 最后一项历史格式重复封存兼容性：旧证据封存于新指纹字段引入之前，重复封存时直接复用已存在且校验有效的历史证据引用，不要求补字段、不改变历史字节/revision/contentHash；时间戳重关联拒绝仍生效。
- 在故障注入环境用真实 OpenCode Agent + 原生 `agent-browser` 补齐 B `Virtual reference` 局部探索（142 次原生 CLI）与 A `code-name-select r2` 共享组件局部验证（170 次原生 CLI），A/B 新候选均取得正式确定性证明，promote 至第 6 代 Catalog（active `register-a r6`、`register-b r5`）。

### R70 完整交付与证据归档（已完成）
- 生成 B 业务完整证据包 `docs/evidence/v036-m4/20261222-b-runtime-evidence.zip`，含 612 项文件 SHA-256 清单、Catalog 第 1–6 代快照、真实知识/候选/运行报告、脱敏 Agent 日志、原生 CLI ledger、失败与负向证据、最小资产差异。校验和：`449db81b21dca29d5e96c3bc2e6e371ec12e80138ea63078615c69ce75b8aa24`。
- 在审核基线 `ae44133...` 的隔离 Workspace 副本上复现并修复历史证据重复封存：两份真实历史报告 `ba-a-r69-local-r2`、`ba-b-r69-local-r5` 分别返回 14/17 个 evidence refs，31 份关联历史证据字节、revision、contentHash 全部未变；改写 `planDigest` 的负向场景被 `KNOWLEDGE_EVIDENCE_INVALID` 拒绝。证据见 `20261222-r69-legacy-reseal-compatibility.json`。
- 最终回归：`npm run build`、`npm run typecheck`、`npm run verify-build`、`npm test` 全部退出码 0；构建一致性 20/20；默认全量 **513 项，372 通过，0 失败，141 默认跳过**，8 项 R69 定向测试全部通过（相对审核基线 505/364/0/141 增加 8 项 R69 定向协议测试）。
- 第 6 代正式稳定入口专项：A `ba-run-cd83d37e-9c01-4bad-a4be-048b1c278fcb`（20/20 阶段、11/11 字段），B `ba-run-5249efa9-a436-49de-b8fc-301c5a46e99d`（24/24 阶段、15/15 字段）；内部模型调用 0、Agent 接管 0、不保存/提交/审批。

### 已实测核心闭环
A/B 业务真实 OpenCode 自主探索、正式候选准入与确定性成功证明、稳定生效、连续三次稳定运行、真实故障注入与局部修正、共享知识影响门禁、错误候选拒绝、知识回滚与撤销，均使用原生 `agent-browser`，无 JS 注入 / Playwright / Puppeteer / Selenium / 直接 CDP。

### 保留的负向与不确定证据
- 首次 A 共享组件 R69 探索因模型余额不足失败（36 次原生 CLI 后），日志保留，未冒充成功。
- `r4` 旧知识在第 6 代隔离副本上两次回滚重验 `STOPPED`（`DROPDOWN_FOREIGN_OPEN`），不作为新的 gen6 回滚成功证明；此前 gen4→gen5 真实回滚成功证据仍保留。

### 未验证环境（不以本地合成结果替代）
Windows 生产入口、公司内网私有模型、真实业务系统、默认跳过专项、最终独立验收 PASS。

不合并 main，不进入 M5。可提交最终独立研发复审。

---

<details>
<summary>历史研发说明（保留，不覆盖最新状态）</summary>

## R68 定向研发（WIP 阶段）
Commit `fb322447ff76b1ec33889d6badd7192b5523621d`，Tree `609084eb184a47cc88248ed99a3ecef59d0df29c`。R64 已独立审核关闭；R68 精确绑定编译回读方法、最终阶段、CLI 序号、完整覆盖；正式 proof 核验实际 runtime 报告；协议模拟记录独立分类，普通 CLI 与正式准入拒绝。最终默认 503 项：362 通过、0 失败、141 跳过。

## M4 继续研发：R64 时序修正及生命周期协议正向验证（WIP）
Commit `d0500f1f936202ad36c6c063dd1d707f7144f4bd`，Tree `f3f0d83d495e7300c7342b3d3e3cecf157a57a1a`。R64 marker 前后夹住实际值读取；M4 协议正向、复用、影响分析、联合生效、回滚及撤销测试通过；默认 501 项：360 通过、0 失败、141 跳过。

## M4 研发中 — 非最终验收（早期）
Commit `5ba334e143c8efed7d7db1181e21baa2a574c574`，Tree `9feb02fdc323559851000d0a68fa7afea989d362`。新增知识发现/复用、探索 Skill、候选准入、稳定执行、局部修正、生效/影响/回滚/撤销机制。默认 491 项：351 通过、0 失败、140 跳过。

</details>
