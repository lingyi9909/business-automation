# V0.3.3 增量配置契约（研发候选）

继承 runtime-contract-v032.md 的系统/业务分离、DRAFT、inspect、digest、登录及 FORM_READY 边界。此文覆盖新增字段；以本版本能力矩阵及实际验证为准。所有浏览器操作仅通过 agent-browser 原生 CLI。

## 统一定位与作用域

旧 { "role":"textbox","name":"名称" } 无需迁移。新增定位对象可选一种主策略：
- role/name：name 可为空，但必须存在 scope，且实际当前作用域内唯一可见。
- css：实际验证的 CSS，支持相对选择器如 .ant-form-item:has(label[title="机构名称"]) .ant-select-selector。
- id、testid、placeholder：分别转换为相应精确属性 CSS。
- label：已验证的表单项 label[title]，默认容器 .ant-form-item，可指定 container；role=combobox/spinbutton/textbox 决定内部控件。
- fallback：最多三个经验证的备用定位对象；主定位不存在时才尝试，歧义停止。备用继承同一 scope，不允许逃回全页。
- scope：稳定唯一 CSS 容器；page.scope 统一应用于页面 features/locators。页面可代表 List/Drawer/Modal，而不要求 URL 变化。新增 Drawer 由 click 目标 pageRef 后等待目标特征表示。例：
    {"id":"form","pageRef":"drawer-page","scope":".ant-drawer-content","features":[{"css":"h2"}],"locators":{"org":{"css":".ant-form-item:has(label[title=\"机构名称\"]) .ant-select-selector","role":"combobox"},"orgInput":{"label":"机构名称","role":"combobox"}},"unverified":[]}
禁止存储 @eN、随机运行时 ID 和 first/last/nth 位置猜测；实际可见性/唯一性须验证。role 局部快照引用与其他快照不共享；稳定 batch 优先使用 CSS/属性定位，带备用或局部 role 定位不能放进 batch。

## dynamic-select 扩展

保留旧 scope/optionRole/searchTarget/labels 配置。真实虚拟列表可添加：
    {"kind":"dynamic-select","target":"org","parameter":"org","dynamic":{"scope":".ant-select-dropdown:not(.ant-select-dropdown-hidden)","optionRole":"option","association":"orgInput","optionCss":".ant-select-item-option","selectedCss":".ant-form-item:has(label[title=\"机构名称\"]) .ant-select-selection-item","scrollCss":".rc-virtual-list-holder","maxScroll":78}}
association 引用实际输入控件，运行时读取 aria-controls，动态关联唯一可见 Portal；不保存随机 ID。optionCss 在关联面板中以精确 title 匹配实际可点击选项；searchTarget 可选，滚动仅限 scrollCss，最大80次；滚动后重新定位。点击失败前后读取选中 title，最多3次有界恢复，不反复切换已选标签。
多选使用 string-array（最多30个互不重复字符串）、multiple:true、实际 selectedCss 与 removeCss（已验证的组件清除入口），回读 method:titles 比较数量及每个精确 title。暂不支持多选映射。已符合目标时跳过；已有不同集合时，原生 hover 使实际清除入口可操作，清除后确认0标签再重建。keyboard 策略要求 association、searchTarget、optionCss，读取 aria-activedescendant 并在关联面板精确核对 role=option 与 aria-label，最多40次逐项确认后才 Enter。非标准选项属性、非唯一面板、特殊虚拟列表需要补充证据。

## 日期时间

picker 动作独立 single 阶段，必须有立即回读和最终回读。
    {"kind":"picker","target":"date","parameter":"date","picker":{"mode":"panel","scope":".ant-picker-dropdown:not(.ant-picker-dropdown-hidden)"}}
mode=input 用 fill + 经验证 commit:Enter/Tab；默认 Tab。panel 为当前 Ant 5 英文日历样式适配，定位实际 date title、年月按钮、时分秒 data-type/data-value 及内部确认；禁用日期或时间不猜测。date-range/dateTime 范围使用 endTarget，read method:range 与 endTarget 比较两端。输入 date=YYYY-MM-DD，time=HH:mm[:ss]，datetime=YYYY-MM-DDTHH:mm[:ss]，date-range/datetime-range 为两个合法且有序的值。现支持标准 ISO 日期与空格分隔 datetime 实际显示。特殊本地化/格式及远距离多面板范围尚未充分验证；标准只读 datetime-range 已在两条真实链路完成，不能以结构通过代替真实验收。

## 输入清空与表格/弹窗
仅当 string 字段显式 constraints.minLength=0 时接受空字符串；单行受控 Input 使用已实测 focus + End + Shift+Home + Backspace，而非仅改变 DOM 显示值。立即及最终回读均须匹配。Table 查询及已验证的稳定行 CSS/行内点击、Modal 与 Drawer 的打开/关闭通过原有 click/pageRef/waitState（关闭用 absent）表达；不承诺任意动态表格分页或行键参数化。

## 回读和状态

单选 text/label 或实际 value；多选 titles；范围 range；checkbox checked。每个业务字段均须最终回读。保留 READY_FOR_USER_CONFIRMATION 与真实 FORM_READY 区分。新增 metrics.fullSnapshots/localSnapshots/components；实际 CLI 与浏览器指令分开统计。未知能力不标 VERIFIED。所有保存/业务提交/审批不在执行范围。组件内部确认仅在已验证 picker 面板执行。
