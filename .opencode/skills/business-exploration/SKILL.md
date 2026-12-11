---
name: business-exploration
description: V0.2.3 无预配置的原生 CLI 自主业务探索及 DRAFT 资产生成。
---
# 首次探索（默认）
1. 从用户当前对话获取授权测试地址、用户名、密码、固定验证码、业务目标和合成数据要求，缺必要信息才询问。自行生成小写字母/数字/连字符的 systemId/businessId（不得含账号或密码），确认现有同系统资产不冲突；无需用户登记 ID、配置文件或 safeButtons。先加载 agent-browser 官方 Skill、business-login；如官方 Skill 不可用，以已安装 CLI 的 help 确认受支持命令，不安装外网工具。
2. 直接使用 Shell 调用 agent-browser 原生 CLI 建立独立 session，打开用户指定测试地址，按 business-login 完成登录。不得强制经过 business-explore.mjs、business-login.mjs 或人工观察脚本。所有调用复用同一 session；Windows PowerShell 的 ref 和值用单引号包裹，内含单引号写成两个。根据官方 Skill 和当前 CLI 版本确定命令语法；检查失败状态和退出码。
3. 使用 snapshot -i -c、click、fill、select、check、uncheck、get value、is checked、wait 等原生能力识别菜单路径、页面及控件；必要时完整或局部 snapshot，使用截图识别自定义控件（仍通过原生 CLI）。未知语义不猜，菜单、普通输入、无副作用弹窗无需逐次确认。只使用最新 ref，页面变化后重新定位；优先持久语义定位，不把 @eN 保存到资产。关键导航前后、会话恢复、登录失效信号或异常时核对登录状态及可观察身份；不在每个稳定字段重复身份查询。身份不符、未知状态或回读失败停止，不重登/重试。
4. 识别字段类型、必填、格式、值域、联动、日期和弹窗；只用合成数据准备表单，禁止自动保存、真实业务提交/审批及未知副作用。稳定无依赖操作一次规划，用原生 batch --bail（根据已安装版本支持的命令参数或 JSON stdin；不把凭证写到临时文件）；检查每项结果。动态联动、导航、弹窗分阶段，明确等待及重新定位。通过 get value、is checked 或其他适用原生读取能力回读，核对预期合成值；匹配才 VERIFIED，不一致 FAILED 并停止，无法验证 UNVERIFIED。不要为每一条稳定操作重新调用模型或重复完整快照。
5. 用 node scripts/business-project.mjs scaffold <systemId> <businessId> 自动创建本地资产目录（可在探索后进行）；不需要 config/local，也不需要用户准备模板。若已存在复用并核对系统，避免覆盖已验证知识。按 docs/business-asset-contract-v020.md 的现有 JSON 契约填写系统 login-plan/logout-plan 和 LOGIN.md、业务 manifest/business-plan/input-schema/test-cases/SKILL.md/exploration-report.md。仅记录脱敏的页面语义定位、操作阶段、字段与参数引用、验证证据和未覆盖组件；逻辑 credentialRef 为格式占位，不保存实际凭证。专项 Skill 放业务知识，执行配置放可复用动作、等待与回读，不记录命令、真实 URL、实际身份、原始快照或动态 ref。现有格式不能表达的控件/条件记录知识及能力缺口，不伪造。区分 VERIFIED/UNVERIFIED/FAILED；仅真正通过的用例 verified:true。保持 DRAFT。
6. 按需通过 business-logout 退出并关闭专用会话；在失败时停止业务动作，仅允许安全退出/关闭及整理已获得的脱敏证据。执行 node scripts/business-project.mjs validate <systemId> <businessId> 校验草稿结构，汇报资产、实际验证和缺口；CLI/快照/batch/回读次数和耗时仅在能可靠统计时报告，否则 UNKNOWN。禁止发布/安装草稿或正式执行。

## V0.3.0 可执行资产适配提示
首次探索流程不变。沉淀资产时参考 docs/runtime-contract-v030.md：需要可验证的验证码状态变化、菜单源/目标页面、阶段依赖、声明式普通 click/choose、字段读值方式和最终所有输入参数回读。只把真实观察证据标 VERIFIED，不把旧 Markdown 知识直接当可执行程序；未知条件保留 UNVERIFIED。不要自动批准执行，也不要在探索时提交。
