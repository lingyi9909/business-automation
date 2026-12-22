# 遗留问题与下一步建议（V0.3.7-lite）

## 远端推送状态（如实记录）

本地实验分支已完成独立 Commit：`14e9e6f3dae57cb006b11d5d7d423172496adb3c`（父提交为验收基线 `277565c1...`），工作树干净。
但**远端推送未成功**，与仓库历史中记录的 "GitHub push delivery blocker" 一致：

- `git push` 走 HTTPS 时要求 GitHub 用户名/凭证，当前容器无人机交互凭证，进程挂起后已终止。
- GitHub 集成 token 无写权限：创建远端分支返回 `403 Resource not accessible by integration`。
- 未绕过该权限限制。交付以本地 Commit + 离线补丁 `v037-lite.patch`（位于实验分支工作区根目录外的交付目录）为准。

后续由有仓库写权限的操作员执行：
```powershell
git checkout -b experiment/knowledge-lifecycle-lite 277565c1403988d98116833e56518545ffa017a7
git apply <交付目录>/v037-lite.patch
git add -A && git commit -m "feat(lite): V0.3.7-lite 轻量知识生命周期" 
git push -u origin experiment/knowledge-lifecycle-lite
```
或直接推送已有的本地 Commit `14e9e6f`。

## 必须补做的真实验收（本轮无法完成）

本容器没有 agent-browser、没有授权内网测试系统、没有测试凭证，因此以下验收项**尚未完成**，不能声称通过：

1. **真实首次探索**：从无业务知识的 Workspace 开始，由真实 OpenCode Agent + 私有模型 + agent-browser 自主探索 A/B 合成业务，生成知识并经 `business-lite activate` 验证生效。
2. **真实日常执行**：A/B 各用不同测试数据连续执行至少 3 次，确认全部 FORM_READY、字段与联动准确、原有表格行与无关数据不变、程序内部模型调用 0、不进入 Agent 探索。
3. **真实局部修正**：分别模拟业务字段定位变化与公共组件变化，验证诊断、局部探索、最小修改、自动生效、失败保留原版本、未验证共享知识不影响其他业务。
4. **真实性能对比**：在 Windows 内网用同一 A/B 应用实测 M4 与 lite 的耗时、CLI 调用、模型调用次数。

补测方法：在有 agent-browser 的 Windows 环境按 [windows-deployment.md](windows-deployment.md) 执行；真实 CLI 测试入口为 `BA_M3_NATIVE_CLI=<agent-browser 绝对路径> npm test`（相关用例在变量缺失时按设计跳过）。

## 已知取舍

1. **两套入口并存**：M4 的 evidence/Manifest/promote 代码与 Skill 保留用于兼容，轻量路径不经过它们。任务书允许"不要求立即删除所有历史实现"，但要求逐步收敛；本轮已完成"新路径不依赖旧流程"，**长期收敛尚未做**。建议独立验收通过后再删除重复入口，避免同时维护两套核心编排。
2. **轻量索引 vs M4 catalog**：`lite.json` 是独立于 catalog 的每业务闭包索引。这是实现"未验证业务不被强制切换"的最小信息，不是审计框架；但它与 catalog.active 需要一起备份/恢复（已验证备份原语覆盖整个 Workspace）。
3. **pending 复验的语义**：待验证业务下次执行时直接用新共享版本执行；成功清除 pending，失败保留旧版本与 pending。这意味着失败的那次执行已在页面上留下了表单准备结果（仍为 FORM_READY 或 STOPPED，无持久化副作用），没有"先验证再执行"的额外一次运行。这是刻意减少执行环节的选择。
4. **诊断深度**：`liteDiagnose` 复用 M4 的错误分类与阶段映射，但不要求 experience 证明资产；若失败发生在未被编译计划覆盖的位置，返回 `UNRESOLVED`，需人工判断。
5. **版本标识**：`package.json` 仍为 `0.3.6-dev.m4`，避免改动已验收基线产物；轻量版本通过 `business-lite.mjs version` 与文档标识为 `0.3.7-lite`。正式发布时再统一版本号。

## 建议的下一步顺序

1. 在 Windows 内网完成上节 1–3 项真实验收，记录真实数据（不是协议替身数据）。
2. 若验收通过：确定 lite 为默认路径，逐步废弃 M4 复杂治理 Skill 与 CLI 子命令，减少并行入口。
3. 若验收中发现字段/联动判据不足：优先加强 `checkDeterministicSuccess` 与 `business-runtime.mjs` 的实际回读，不新增证据/防伪框架。
4. 仅在真实数据证明有必要时，再优化共享知识复验策略；保持"未验证不强制切换"的底线。
5. 独立研发验收申请前，确认所有真实运行记录只留内网，不外传凭证、真实 URL 或页面数据。

## 本轮明确不做

- 不换 agent-browser、不引入 Playwright、不重设计编译器/执行器。
- 不进入 M5、不合并正式研发分支。
- 不新建证据封存、摘要校验、防伪或权限审计框架。
- 不用模拟记录代替真实 Agent 探索或浏览器运行。
