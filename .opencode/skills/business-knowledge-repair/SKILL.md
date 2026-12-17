---
name: business-knowledge-repair
description: 从原 STOPPED 报告定位失效知识并按最小范围局部探索、候选回归和显式生效。
---
# 局部修正
1. 从用户提供的 reportRef 或执行历史确定 systemId/businessId，调用 node scripts/business-project.mjs knowledge diagnose <systemId> <reportRef>。只读取对应脱敏报告与失败阶段，不全量加载历史。
2. 根据 classification 区分环境/CLI/HTTPS、输入、认证/会话、临时加载、定位或组件策略、观察与业务规则。不确定时先核对页面，不自动修改知识。确认原执行已结束、cleanup 状态明确；未知结果不得盲重试。
3. 用 knowledge show 读取失败资产精确 kind/id/revision/contentHash，以及字段依赖和当前公共 recipe。用 business-system-exploration 复用适用认证、导航，到局部目标页面。只用 agent-browser 原生 CLI、合成数据及当前作用域实际观察失效字段与必要前置依赖；不擅自保存、提交、审批。
4. 定位变化优先修改业务 binding；只有实际证明公共策略变化才修订或新增共享 recipe。新 revision 不覆盖原文件；先 knowledge put，再 knowledge show 重读并核对。knowledge diff <systemId> <kind> <id> <oldRevision> <newRevision> 输出结构差异；knowledge impact <systemId> <selectionFile> 列出受影响稳定业务。
5. 记录真实局部探索和旧失败证据。公共知识与未变化绑定可以复用精确已有证据；新 business revision 的所有 binding/stage/happy-path 必须与新精确配置关联，必要时复用已观察事实但重新核对实际适用性；无法覆盖则保留 gaps。不得把旧 revision 的证据直接当新 revision 的成功。
6. 按 business-v2-exploration 重新验证完整候选闭包及探索证据，使用原执行器进行所有受影响业务的完整候选验证。分别取得 DETERMINISTIC_VERIFIED proof。任何一项失败，保持原 Catalog，原报告及修订不删除，不自动接管。
7. 仅用户明确要求生效且看到影响摘要后，通过 business-knowledge-management 的 promote 流程原子切换。若确认旧稳定知识已经失效，可向用户说明并显式撤销对应错误 evidence/proof；不因一次临时故障自动撤销。
8. 后续新任务直接读取新稳定知识；不重新探索成功的公共部分。记录实际局部范围、CLI 次数、模型次数或 UNKNOWN。
