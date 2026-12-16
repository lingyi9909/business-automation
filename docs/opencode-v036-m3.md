# V0.3.6-dev.m3：确定性组件、联动及表单行

研发基线 ee28acd4d5e0713b3375e38372dd74a2a80da800。沿用已审核 docs/design-v036 契约及 R56—R60，Schema 不改，M1 Workspace 与 V1 原始资产保留。不引入新运行依赖。M3 是阶段研发，不是完整 V0.3.6 发布。

## 1. 运行边界

仍使用原 business-knowledge-compile → compileStages → runBusiness → nativeTransport。V2 仅可结构检查、编译，普通业务 inspect/run/logout 不开放，候选证据准入与稳定生效待 M4。实际 M3 验收通过隔离虚构 fixture 调用同一执行器，不增加普通入口的测试绕过。独立认证沿用 M2 的证据、摘要、地址、版本和会话回执。编译版本 v2-m3.2（R64），新的 V2 planDigest 对应确切闭包和 IR；旧 V2 确认摘要不能直接沿用。V1 十文件摘要、资产根和原 IR 保持兼容。

查看实际本地资产路径：

~~~powershell
node scripts/business-project.mjs asset-root
node scripts/business-run.mjs list
node scripts/business-project.mjs knowledge compile <systemId> <businessId> <selection.json>
~~~

真实内网资产不得提交外网；Markdown 仍用于模型理解，运行时只读结构化 IR；不生成伪 V1 资产、验证证据或新账号密码文件。

## 2. Type-Enter 与确定性降级

按已审核 component.dynamic 和 slots 配置：
- inputMode=type：原生 type <selector> --clear [--delay 0..100] -- <query>；verified-empty 时实际回读空输入才允许输入。允许原生 Batch Type；搜索词精确回读。Type 逐字符搜索变化与真实物理 keydown 事件不是同义。
- active-exact：实际唯一精确候选和 aria-activedescendant 指向目标活动选项。
- unique-exact-active-owner：实际唯一精确候选与 activeOptionCss 确认目标活动项及输入归属。
- verified-exact-input：独立实际选中 locator；实际已验证 ownerCss 和焦点，marker/commit-probe，拒绝/加载 marker；不强制存在可见 Option。Enter 只有一次，后续实际选中值验证，Drawer 丢失即停。
- click-then-keyboard：先真实 Click，明确原生遮挡诊断后重新读取当前真实选中值；已经正确则不重复；仅识别本轮实际 CLI 证实的 `is covered by <...> at its click point`；禁用、未知失败、不同已选值、焦点/owner 丢失不允许键盘降级。有限 maxKeys 及活动项证据，不靠首项猜测。
- 旧 V1 click/keyboard、多选、picker 逻辑保持兼容。多选 Escape 只用于原已实际验证的 verified-escape 配置；不将未知关闭策略静默映射为旧策略。现代多选和未知组件组合保留明确缺口。

原生 transport 仅允许有限 type flag、限定选择器、原生读写/按键；不使用 eval/JS 注入、直接 CDP、Playwright 等。原始 CLI 错误诊断只用于分类；报告保留脱敏错误码与降级原因。

## 3. 搜索、候选、选中值

values.queryMode=input/mapped 与 matchMode=input/mapped/code-name 独立，映射必须确切。搜索输入不是实际选中。codeName.separator/order/inputPart 明确恰好两个非空部分，按规则 trim，精确比较输入部分；提供完整映射时同时核对两部分；已提供映射但缺当前值时在 open 前拒绝。未提供名称时只证明编码精确（或仅名称精确），不宣称另一部分已匹配用户预期。最终 readback 使用同一规则。未匹配、候选歧义、错分隔符、空部分均不盲选。

## 4. 观察字段及行

write 字段执行实际组件策略并立即回读；observe 不引用写组件，纯观察阶段，无 fill/select/check。expected.source=literal/input/mapped；expectedInputs 与 lookupInputs 放在本次 stdin businessData 中，不写表单、不独立计入最终字段。缺失或映射错误在 open 前停止。observe 按实际 value/text/checked 等及 settled marker 轮询，依赖已完成且已回读。旧值即便相同，有已知待处理联动时仍需实际就绪或变化证据。最终全字段重新实际回读，观察漂移失败。实际报告不保存真实字段值。

**R64 联动观察门禁：** 按观察字段的直接、传递写入祖先，在每个实际父写入阶段前保存实际回读基线。已绑定行别名重新验证唯一行身份并仅在该行内读取；尚未绑定/不在当前页为 UNCOLLECTED，稳定 CSS 唯一作用域内确证零匹配为 ABSENT，隐藏/不可识别为 UNAVAILABLE，存在则为 PRESENT 且记录是否匹配及 settled 状态。缺失基线不是完成证据。实际父字段无变化仅在目标及声明回读一致的简单写入或现有下拉已选中路径中证明，不重复写入。单个实际变化祖先需要实际值变化、确证不存在后出现或新 settled marker 转换；多个实际变化祖先要求可信的聚合 settled marker 新转换（不能将单次值变化归因于全部父字段）。已验证的静态观察/无变化父字段仍只要求实际值及配置的 settled 条件。缺少完成证据有界停止；不增加固定延时。观察完成前不允许依赖写入，最后仍实际回读每字段及保护旧行。报告 metrics.observationBaselines、observationEvidence、unchangedParents 不记录真实值。

add-row 只点击一次；紧接 wait-row，实际表格唯一、行身份集合只多一个，旧身份不变，绑定 runtime alias。表格行范围根据实际稳定键而非 ordinal 定位。attribute-difference、cell-text-difference、unique-feature 均以实际 UI 读取为依据；cell-text/feature 识别需要能够通过原生 DOM 读取得到可安全表达的稳定 row handle（data-row-key 或 data-testid）；无稳定 handle、虚拟不完整集合等明确 STOP。仅在 wait-row 有界等待期间发现 count 在读取前后变化时重新读取集合，不重新点击新增；稳定集合仍无法识别则停止。读取 native get html 仅用于提取渲染 DOM 的候选安全属性，随后实际 count/visibility/单元格文本确认，不读取 React 内部状态，不修改 DOM，不持久保存 @eN。已有行 row-click 同样通过精确键或声明的 lookupInputs。行字段目前支持稳定 fill/select/check/uncheck 及可读观察；复杂 row 内动态组件/独立 wait 仍不支持，编译拒绝。实际新增行字段最终重新定位；已知旧行的对应字段值新增前后逐一实际读取比对，不声称所有未知字段已覆盖。

## 5. 效率

同一次 pageReady 观察周期内对重复相同 scope 去重，合并各父容器/当前容器/readyScope 的原生 count 批次，再合并实际可见状态批次，零/多匹配停止或等待；无跨页面、写入、渲染、轮询、会话缓存。V1 路径保持旧逻辑。保留必要页面状态、实际选中值、最终回读、父链、依赖及异常检查。metrics.phases/cliKinds/components 继续可追溯；比较 M2 原五字段与 M3 新复杂字段分别统计。

## 6. 实际测试

虚构 fixture：fixtures/v033/m3-app.jsx、m3-knowledge.mjs、m3-server.mjs，独立于历史 fixture。运行开发环境已安装 Ant/esbuild（实际内网运行不需要这些开发依赖）：

~~~powershell
node --test --test-concurrency=1 tests/*.test.mjs
# 设置 BA_M3_NATIVE_CLI 为真实 agent-browser 路径。
# BA_M3_ROUNDS=3，按 actual business 选择两个业务各三次。
# BA_M3_NEGATIVES=1，按 actual negative|targeted success 选择真实负例及专项。
node --test --test-concurrency=1 tests/business-knowledge-m3-native.test.mjs
~~~

历史测试环境变量沿用 M1/M2 研发报告。真实浏览器会话串行运行。正式内网业务仅允许授权测试环境；不保存、提交、审批；内部模型调用0不等于整个用户任务模型0。
