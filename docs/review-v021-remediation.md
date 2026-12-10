# V0.2.1 / R24–R28 第一批定向整改及独立复审

基线：PR #1，feature/m02-deterministic-runner，审核提交 `71f667956bb03258c9cc1b45d4558f29cbce3c70`，Git tree `feedbd624e4e58df0f03f06f1b9cc3dacc4d5616`。用户反馈 CONDITIONAL PASS，独立复测164项：111通过、0失败、53平台跳过；第一批新增11项通过。当前仅复审五项，不扩大业务或合成测试范围。

| 项 | 整改与证据 | 限制/复审 |
|---|---|---|
| R24 P1 | `opencode.json` 共享默认拒绝 permissions + tool.use policy，Agent 同样默认拒绝；只开放列举的草稿读写（edit ask）、模板/文档读取、指定 Skill 和 question。取消 Agent shell 例外及 Command 参数占位；操作员独立运行脚本。`docs/opencode-permission-review-v021.md` 10项实际版本验收。 | 静态检查通过，OpenCode runtime NOT_RUN。官方文档说明无占位参数可能追加，Shell 块可能在工具权限外展开；必须在实际版本验证 P03；更高层规则、插件、替代 Agent、路径规范化、外部访问/附件边界需实际核对。任何负例失败即停止，不全开权限，不改全局。不是 OS 沙箱。 |
| R25 P1 | `scripts/business-project.mjs` 将凭证类键例外限定于合法 locators 字典，允许 role/name 或未验证标记，不允许值或额外属性；credentialRef/originRef 为逻辑 ID。新增合法登录配置、模拟凭证负例和任意嵌套拦截。 | 不证明自由文本或 ID 没有真实信息；人工审查。 |
| R26 P1 | DRAFT 页面、字段、阶段、用例 ID 唯一；检查页面、参数、定位、回读、等待、导航及前序阶段依赖引用，拒绝未定义、重复、自依赖/环/前向依赖；动作白名单、已知结构及基础类型。null/UNVERIFIED 显式未验证，不推断缺失事实。 | 不是完整业务语义引擎；不证明操作副作用、定位唯一实测或可执行性。 |
| R27 P1 | JSON 组件和 manifest DRAFT 结构状态为准；Markdown 要求固定草稿头及业务标识，拒绝明显状态冲突和有限明文敏感模式；不接受字符串 DRAFT 作为授权。观察报告带 modelInputAuthorized:false，项目不允许读 reports/；人工审查最小信息，禁止自动导入。无批准/发布/安装或执行接口。 | 不是可信发布签名或完整凭证扫描；可访问名称、任意字符串或编码仍可能含敏感信息，不能直接传模型。实际权限负例待运行。 |
| R28 P2 | `docs/exploration-handoff-v021.md` 系统/页面逻辑引用、认证状态、验证码点击及初始化独立证据、身份/退出、联动与等待重新定位格式；按需 Skill 更新。 | 仍为操作员辅助探索；自动登录、真实配置执行与发布门禁留第二批。 |

## 实际研发验证
- Linux Node 22.16.0 与 Node 24.11.1：`node --test --test-concurrency=1 tests/business-project.test.mjs` 各 24/24 通过，0 失败/取消/跳过（原11 + 新13）。详见 `build-test-v021-node22.log` 与 `build-test-v021-node24.log`。原153项 V0.1.11 核心相关测试未删除/修改，本轮按定向复审要求未重跑全量177项或真实内网性能。不能声称177项本轮全部通过。
- 原 src/、dist/、examples/、合成测试入口和已有执行测试保持 Git blob 一致；两种实际 Node 运行时 `tsc --noEmit`、独立编译20/20 比对一致。使用原锁定预装 TypeScript 依赖，不重新安装，不增加运行依赖。
- 无 OpenCode/agent-browser Windows 实际环境，本轮不模拟其权限判断，不宣称 R24 通过。真实登录、用户身份、验证码状态与自动执行未实现。保持 T15、正式业务执行/提交/审批关闭，不修改 Code-Harness、不合并 main、不开始第二批。

## 独立复审步骤
1. 在项目根目录执行 `node --test tests/business-project.test.mjs`，验证原11项及 R24–R27 新13项；按本轮原始审核复现合法登录定位、重复阶段ID、不存在的页面/阶段/字段、伪造 Markdown 和敏感模拟值。
2. 核对核心源码、dist 与基线无差异；若具备锁定编译依赖执行 `npm run typecheck`、`npm run verify-build`。合成测试及历史日志不变，无需重新运行全部内网性能测试。
3. 内网用实际 OpenCode V2 按 `opencode-permission-review-v021.md` 逐项测试并记录 PASS/FAIL/NOT_RUN；无需真实凭证或真实业务页面。使用无参数 `/business-explore`，随后普通消息提交脱敏信息；不附原始文件、不放宽配置。P03 不能只看模型回复。
4. 审核 `exploration-handoff-v021.md`，输出 R24–R28 逐项证据、P1/P2 未关闭事项及 PASS/CONDITIONAL PASS/FAIL。仅第一批独立审核及 R24 通过后允许授权测试页面人工辅助探索；第二批另行验收，禁止自行改代码或合并。
