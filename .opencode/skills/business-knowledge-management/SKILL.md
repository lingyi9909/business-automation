---
name: business-knowledge-management
description: 查询本地 V2 知识、候选、稳定证明、影响范围、显式生效、回滚与撤销。
---
# 本地知识管理
- 使用 business-project.mjs knowledge discover/index/show/catalog，按需读取精确修订；不读取凭证或真实原始快照。使用 knowledge index <systemId> experience <offset> <limit> 查询已有经验。使用 knowledge diff <systemId> <kind> <id> <oldRevision> <newRevision> 查看变化路径。
- knowledge inspect-candidate <systemId> <businessId> <specFile> 仅做证据和摘要门禁检查；spec 为 {"selection":[精确 contentRef...],"evidence":[精确 evidenceRef...]}。无真实探索证据或 gaps 未消除时不可执行。
- 确定性候选运行成功后取得 admissionDigest、proof、reportRef、reportHash；尚未自动生效。用 knowledge impact <systemId> <selectionFile> 查询涉及的稳定业务。
- promote：读取 knowledge catalog <systemId> 的当前 generation，汇总所有受影响业务实际候选成功的 proof。展示精确业务、revision、摘要及影响，用户明确确认后生成临时 JSON spec {"generation":整数,"proofs":[{"businessId":"逻辑业务ID","admissionDigest":"已验证摘要","proof":精确 evidenceRef}]}，执行 node scripts/business-project.mjs knowledge promote <systemId> <specFile>。任何缺证、冲突或失败停止，不自动刷新 generation 重试。
- rollback：查询此前稳定历史及 manifest；先用旧精确 manifest 对当前真实页面重新候选验证，并确认摘要。以 {"generation":当前代数,"previousGeneration":旧稳定目录代数,"proofs":[各业务重新验证的证明]} 调用 knowledge rollback <systemId> <specFile>。旧历史成功不能替代当前验证；共享改动需要所有影响业务的证明。
- revoke：用户明确确认错误证据后，使用 {"generation":当前代数,"evidence":精确 evidenceRef} 调用 knowledge revoke-evidence <systemId> <specFile>，原始证据及报告保留；关联 manifest 停止准入。不得撤销无关业务。
- 所有候选、稳定或失败记录都在内网 Workspace；不提交真实知识或凭证到 Git，不修改执行器，不做业务提交/审批。
