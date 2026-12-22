---
name: business-v2-exploration
description: M4 V2 业务专项首次探索、字段绑定、候选资产及编译；使用既有 M3 能力。
---
# V2 业务专项探索

1. 读取用户指定的测试系统、业务、合成输入及授权；已提供信息不重复询问。加载 business-system-exploration，执行 knowledge discover，按需读取精确公共修订；已有稳定证明指针时不得默认重新探索，先检查正式准入能力。若普通 inspect 通过稳定准入，转 business-execution，不再探索。
2. 直接使用 agent-browser 原生 CLI，复用已有认证及导航，到实际业务页面。验证目标容器（列表、Drawer、Modal 等）和实际页面特征，不在全页猜测同名控件。只用合成测试数据，不做持久化业务动作。同名控件可能同时留在活动和隐藏的页签内。把一次点击写成知识前，在动作发生时的页面核对点击目标，并在动作后的页面另行核对等待目标。使用原生 snapshot 和 get count 验证作用域及控件唯一性。
3. 对每个未知字段确认类型、必填、格式、约束、作用域、唯一 locator、实际读写方式。复用公共 recipe 的 slots，通过业务 binding 表达差异；必须实际验证当前 binding，不能借用其他业务的成功结论。
4. 对动态下拉，根据实际页面行为验证 Type-Enter、active-exact、unique-exact-active-owner、verified-exact-input、click-then-keyboard 或 click。验证编码—名称复合值、活动选项归属、关闭与回读；不能猜测 Enter 已确认。虚拟列表遮挡按 M3 已验证策略处理。
5. 只读联动使用 observe，预期 literal/input/mapped，按实际父依赖（直接、多个及传递）验证新值及 settled marker；旧值暂存不能作为完成证据。确认动态新增行唯一身份、row alias、wait-row 和行内回读；保护原有行、非目标列表。能力不支持则留 gaps，不修改执行器、不注入 JS。
6. 形成有限、无持久副作用的 stages（field/batch/click/add-row/wait-row/final-readback），按依赖顺序编排；最终回读所有字段，包括只读观察字段、已提供可选字段和新增行身份。确认原行、列表不变。每个 field/binding/stage/happy-path 需对应实际观察，不伪造证据。
7. 按 `knowledge schema businessAsset` 查询结构，沿 $ref 读取 binding、businessStage 等实际需要的契约。候选只使用本轮实际观察和 discover 返回的精确复用资产。必要缺口保留在 verification.gaps；所有公共资产用 kind/id 引用，精确修订通过 selection 选择。先保存公共候选，再用 `knowledge put <systemId> <file>` 保存业务候选，重读每个 contentHash。不可覆盖历史版本。
   跨页菜单跳转使用导航步骤 `kind=navigate` 并记录实际目的页；同页点击记录已观察到的后继特征。业务字段省略 `page` 时继承 `preparePage`；进入另一表单容器后，字段和阶段都要引用该表单页。观察字段单独安排 field 阶段，并在最后回读。
8. `knowledge discover <systemId> <businessId> <selection-file>` 重新确认闭包与待解决项；运行 `knowledge validate <systemId> <businessId> <selection-file>` 及 `knowledge compile <systemId> <businessId> <selection-file>`。结构/语义/编译通过仅代表结构可用，不代表真实探索或执行已通过。遇失败读取 error/detail 定位最小差异，生成新 revision，重新保存和编译；不盲目放宽定位或回读。
9. 报告实际探索模式、真实 CLI 版本、已复用/新发现/修订/未解决 ref、各绑定和非持久阶段回读结果、happy-path、CLI/模型调用数（不可测量为 UNKNOWN）。原始脱敏报告与证据必须精确对应候选字节。按 docs/opencode-v036-m4.md 的探索报告契约保存实际观察；使用 knowledge record-exploration <systemId> <reportId> <reportFile> 存储原字节，knowledge seal-exploration <systemId> <reportId> 取得精确 evidence refs。只有实际 OpenCode Agent 探索可作为正式候选探索证据；使用 evidenceClass=AGENT_OBSERVATION，保留实际本地脱敏 CLI 操作记录及序号，逐字段记录实际方法、最终回读 stage 和实际/预期摘要，逐阶段记录真实调用范围。compile 的 readbackMethods 仅用于核对，不得替代真实回读；固定测试驱动、PROTOCOL_FIXTURE 不得冒充 Agent。
10. 明确状态：候选在缺证时为 DRAFT 或 STRUCTURE_VALID；写出 selection/evidence spec 后用 business-run inspect <systemId> <businessId> --candidate <specFile> 固化 Manifest。仅用户明确确认对应 admissionDigest 后，加载 business-execution 单次候选 run；DETERMINISTIC_VERIFIED 后仍需另行明确 promote，不自动生效。安全退出或保留专用测试会话按用户意图处理。
