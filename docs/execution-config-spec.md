# 配置协议 v0.1.1（仅模拟原型）

- `environment=test`、`stage=prepare-create`；任务同时绑定 `businessType`、`configVersion`、`configDigest`、`taskId` 和 `browserSession`。
- `configDigest` 是经严格校验的配置对象按递归键排序 JSON 编码得到的 SHA-256；不替代发布文件原始字节摘要或签名。若配置修改，必须重新计算任务绑定摘要（仅在 Mock 例子中由测试调用 `configDigest`）。
- `fields` 每项必须绑定唯一 `target`；支持 `required/maxLength/enum`。可选 `derivedFrom` 显式指向另一实际填写的直接源字段，禁止自引用、循环、无来源及对联动字段直接写入。即使联动字段没有直接执行步骤，传入的原始期望值仍参与最终验收。
- `locators`：限定 role/name/exact/requiredMatches=1，禁止重复语义定位和持久化动态引用。`pageFeatures` 至少两个不同的 heading/button 标识；模拟页面用 pageId 区分导航，用 generation 标识当前快照。
- `steps` 仅支持 `assert/wait/read/fill/select`。写入仅允许 `${businessData.<已声明字段>}`；目标必须与字段绑定一致。允许同字段多次填写，禁止零写入计划、必填覆盖遗漏、跨字段覆盖。选填未传参且步骤引用时提前拒绝；传入但无验收路径也拒绝。
- 最终验收基于冻结的原始业务输入和字段绑定，通过同一代次快照读取全部期望字段，再确认页面和代次。任一不匹配时无 `FORM_READY`。
- `BrowserAdapter` 必须提供不可变 Context、原子 capture、代次绑定操作和 confirm、AbortSignal、cancel。`cancel` 返回 true 只表示适配器确认撤销后续操作能力及资源清理；未确认必须报告 UNCONFIRMED。真实 agent-browser 能否实现这些语义由 T00 验证，不假设已有 CLI 支持。
- 模拟阶段单操作默认5秒，阶段默认60秒，取消清理默认1秒；调用方可在受限范围内配置。同步阻塞不可由 JS 定时器强行中断；真实进程必须可杀死及回收、限制 stdout/stderr、避免遗留子进程和已提交副作用。失败后不会继续动作，已经发生的动作不宣称回滚。
- 发布验证：诊断入口不可信；未来受保护启动层固定 Ed25519 公钥和绝对发布根目录。发布路径 `<root>/<businessType>/<version>/config.json|release.json|release.sig`，签名针对 release.json 原始字节，release 包含 businessType/version/environment/status=RELEASED/sha256。验证签名、文件摘要、标识、路径边界；签名通过也不是执行许可，实际入口禁用。真实部署还需单独发布身份、只读配置/公钥 ACL、私钥离线保管、运行身份隔离、防止检查和启动间文件替换及 Windows reparse point 验证。
- 不实现 YAML、完整业务 Schema、身份授权、状态持久化、真实写入、TeamAI 集成。以上是原型内部契约，不是 TeamAI 或 agent-browser 原生语法。

## V0.1.2 可选字段缺省语义（R16）

- 缺省（JSON 对象无该键）与显式空字符串 `""` 不等价。当前 Mock 缺省字段若没有执行步骤，则既不操作也不验证，原值可保留；若步骤引用缺省值则提前拒绝。显式空字符串只在字段校验允许时作为实际值写入并回读。
- 未来真实资产包必须为每个可缺省的字段明确选择并审核 `onMissing` 语义（设计名，当前 Schema 尚不接受）：`preserve` 保留已知且业务允许的原值，并验证约定的前后状态；`clear` 清空并回读；`default` 验证批准的默认值（必要时显式填写）；`ignore` 仅限经证明不影响提交、审批及业务结果的字段。未声明策略应拒绝真实执行。禁止把缺省自动转换为空字符串，也禁止默认忽略可能参与写入的残留值。
- 新建表单必须验证初始状态或清理历史值；不得仅因输入未传某字段，就认定旧值安全。联动字段应在最终验收检查实际结果，审批核对也应包含生效的默认/保留字段。具体策略、控件清空能力和真实回读随首个业务接入验证，尚未实现到执行器。正式 Execute Mode 仍禁用。

## V0.1.2 实际截止时间（R14）

阶段从 executeMock 入口的单调时间起算；每次 Adapter 调用单独计算操作截止时间。调用前、实际调用前、成功/异常返回后及最终成功前检查实际时间。两者均超时优先报告阶段超时（已先收到的外部取消仍保留其原因）。定时器与 AbortSignal 仍用于异步取消。同步阻塞不可强制立即中断，返回后必须判失败并停止后续操作，已发生写入不宣称回滚；真实进程终止与清理仍待验证。
