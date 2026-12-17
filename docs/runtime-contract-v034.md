# V0.3.4 R44—R47 增量资产契约

继承 runtime-contract-v033.md；本文件只覆盖定向整改部分。既有登录、导航、FORM_READY、资产 DRAFT、inspect/digest、字段回读和业务不保存/提交/审批边界不变。所有浏览器操作仅 agent-browser 原生 CLI。

## R45 作用域一致性

- page.scope 为页面、列表、Drawer 或 Modal 的唯一稳定容器。
- locator.scope 为该页面之内的相对容器；有效作用域由 page.scope + 空格 + locator.scope 组合，而非覆盖。无字段 scope 时继承 page.scope。旧资产已重复写入页面前缀时，局部适配为相对选择器。
- role:name 为空且有有效 scope 时可用于匿名控件；作用域内唯一才使用。主定位不存在才尝试已验证 fallback，备用定位继承主定位有效 scope，不能指定其他 scope 或跳到全页。歧义停止。禁止前导兄弟组合器逃离有效范围。
- 结构 validate、compile 和运行时使用同一语义。编译不修改原始资产对象，重复编译不会累加 scope。
- 所有写操作继续要求可操作的可见节点。Ant 非搜索 Select 的匿名辅助 input 可能不可见；仅关联属性读取可使用已确认唯一的辅助节点，不能拿它冒充实际可点击控件。
- 操作定位、关联读取和最终字段回读共用有效 scope；不要永久存储随机 ID 或 @eN。

示例：

    {"id":"form","pageRef":"drawer-page","scope":".ant-drawer-content","features":[{"css":"h2"}],"locators":{"orgInput":{"role":"combobox","name":"","scope":".ant-form-item:has(label[title=\"机构名称\"])"},"typeInput":{"css":".known-field-input","role":"combobox","scope":".ant-form-item:has(label[title=\"业务类型\"])","fallback":[{"role":"combobox","name":""}]}},"unverified":[]}

## R44 弹窗打开、关闭与动画

page.readyScope 可选：独立的实际页面 CSS，要求 page.scope 存在，表示已经通过首次探索确认的稳定可操作状态。它不是相对 locator.scope。必须实际观察进入/退出动画和隐藏 DOM 的生命周期，不应猜测动画类。例：真实 Ant 5.27.6 Modal 进入时 ant-zoom-appear，退出时 ant-zoom-leave；稳定状态的例子：

    {"scope":".ant-modal:has([title=\"业务详情\"]) .ant-modal-content","readyScope":".ant-modal:has([title=\"业务详情\"]):not(.ant-zoom-enter):not(.ant-zoom-appear):not(.ant-zoom-leave) .ant-modal-content"}

明确弹窗切换的 click 可声明 overlay:"open" / "close" 与 pageRef；打开须验证目标 page.scope / readyScope / features；关闭须有源 page.scope / readyScope。旧的显式 close click + 目标页 waitState expected:absent 且实际选择器等于源 scope 的资产也复用关闭恢复。对普通业务 click 不启用重试。

    {"kind":"click","target":"close","pageRef":"form","overlay":"close"}

关闭成功以实际隐藏/消失为证据（Ant DOM 可能保留）。关闭后短周期读取可见、稳定/动画状态；若仍动画则等待；仅确认仍打开、稳定且关闭控件可用才有限重试，最多3次。现有阶段超时不延长。出现 OVERLAY_CLOSE_DISABLED、OVERLAY_CLOSE_UNCONFIRMED、OVERLAY_TRANSITION_UNCERTAIN 时停止并保留诊断。打开只确认实际稳定状态，不盲目重复打开按钮。

## R46 浮层归属

Select 优先使用实际 aria-controls，并限定已验证的可见面板；不保存随机 id。关联读取须唯一，搜索、选项与最终选中值仍限定实际字段。已存在外来面板或多候选时拒绝猜测。已有 V033 dynamic-select 配置兼容。

Picker 面板模式先确认当前无其他同类可见面板，再打开目标控件，确认新出现唯一面板；有实际归属规则时增加 picker.ownerCss（相对于该字段有效 scope，表示目标控件进入实际活动状态）。真实 Ant 5.27.6 picker input 无 aria-controls，使用对应表单项内 .ant-picker-focused 作为已验证的补充归属证据，不冒充标准 ARIA 关联。例：

    {"kind":"picker","target":"date","parameter":"date","picker":{"mode":"panel","scope":".ant-picker-dropdown:not(.ant-picker-dropdown-hidden)","ownerCss":".ant-form-item:has(label[title=\"业务日期\"]) .ant-picker-focused"}}

日期导航、选择时间及确认前核对唯一面板和目标归属。RangePicker 两端保持同一字段归属。输入模式在配置 scope 时同样拒绝外来面板，并验证关闭后实际值。不能确认归属时停止，不默认选第一个。主要诊断 POPUP_FOREIGN_OPEN / POPUP_OWNER_UNCONFIRMED / POPUP_SCOPE_LOST / DROPDOWN_SCOPE_AMBIGUOUS；禁用实际日期时间分别 PICKER_DATE_DISABLED / PICKER_TIME_DISABLED。特殊组件无已验证归属规则时保留配置缺口，不能自动标记 VERIFIED。

## R47 原生操作效率

dynamic.scrollStep 可选，16—512 px，默认96；必须根据真实列表容器可视高度及实际滚动结果验证，不任意跳过渲染区域。保留 maxScroll 上限、目标唯一性、重新定位与最终回读。当前真实 fixture 128 px，虚拟列表240项。
同一已验证 scope、相邻阶段且上一阶段已确认目标页时复用刚取得的快照，同时重新核对 URL 和当前特征；局部 role 定位仍获取当前子树，跨页或 reidentify:true 仍重新完整捕获。所有实际字段读回不复用旧值。时间组件对实际已选中单元格确认，有限恢复，不以固定等待代替选中证据。metrics 增加 cliKinds、reusedSnapshots、overlayTransitions；统计值见实际测试报告。
