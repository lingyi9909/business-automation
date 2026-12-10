---
name: business-exploration
description: 首次授权测试页面探索、定位与资产草稿生成；仅在 business-explore 时加载。
---
# 首次探索（第一批）
1. 确认 systemId、businessId、测试环境、独立会话、允许菜单和无副作用字段；不确定保存/自动保存/业务提交性质则停。禁止真实业务提交、审批。
2. 优先复用 `business-assets/local/systems/<systemId>/` 中已有系统草稿；缺少登录/退出知识才加载 business-login/business-logout。不要复制登录流程到每个业务。
3. 请操作员在根目录运行 `node scripts/business-project.mjs scaffold <systemId> <businessId>` 创建草稿（不覆盖），通过已有 agent-browser 官方 Skill 学习命令语义。需要新页面时让操作员使用其已确认的独立测试会话导航；自动化只用 agent-browser 原生 CLI。第一批 Agent 自身不直接派发浏览器动作。
4. 使用 `run-windows-explore-observe.cmd` 获取页面角色/名称观察，操作员先检查本地报告，去除敏感名称后再将必要结构交给 Agent；不得传原始快照、真实字段值或身份信息。两项独立页面特征、定位规则、唯一性、类型、必填、输入格式、值域、动态依赖、无副作用边界逐项记录；不知道就标为未验证。
5. 稳定无依赖字段分组；导航、联动、弹窗和结构变化分阶段；每阶段明确等待、重新定位、超时、实际回读；区分观察与实测，禁止把 ref 当持久定位或把两轮回读当原子性。
6. 仅完善本地业务草稿 `manifest.json`、`business-plan.json`、`input-schema.json`、`SKILL.md`、`exploration-report.md`、`test-cases.json`；系统草稿同理。保留 DRAFT，任何未知组件、未验证副作用和能力缺口均写入报告。操作员运行 `node scripts/business-project.mjs validate <systemId> <businessId>` 检查结构。验证通过不等于批准。

V0.2.1：只接收操作员依据 `docs/exploration-handoff-v021.md` 人工整理的最小结构。不得读取、引用、自动导入或要求上传 reports/ 原始观察报告；不得从报告复制真实名称/值。草稿的所有非空引用必须存在，阶段依赖只能指向前序阶段，未探索使用 null 或 UNVERIFIED。Markdown 不授权状态升级。实际 R24 权限验收未通过前不开展真实探索。
