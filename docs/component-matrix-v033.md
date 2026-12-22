# V0.3.3 公共组件能力矩阵

验收证据分为实际 Ant 组件执行、原生 CLI 独立探针、自动契约/模拟测试、未验证；不能互相替代。当前使用 Ant 5.27.6 + React 18.3.1，agent-browser 0.45.0、Chrome、Mac Node26；实际内网 Windows Node24 未验证。

| 能力 | 已开发 | 验证及剩余限制 |
|---|---|---|
| Input/InputNumber | 复用 fill/value，统一定位 | 两条扩展链路文本、整数金额及单行输入清空经最终回读验证；自定义数字格式待专项 |
| Select | 原生 select、旧 choose、动态可视选项、搜索、异步、关联 Portal | 真实 Ant 匿名 Select、同名字段、异步搜索；原生及固定枚举历史回归 |
| VirtualSelect | 实际 option title、指定容器有限滚动、重新定位 | 真实 240 项虚拟列表、目标初始未渲染；极端大数据与非 title 选项待覆盖 |
| 键盘 Select | 关联 aria-activedescendant 精确名称后 Enter | 实际 CLI 探针及完整链路中的异步搜索；非搜索型键盘导航未独立验收 |
| MultipleSelect | 选中集合 title 回读，有界恢复，支持已验证清除入口 | 真实预置标签清除后重建两项集合、两次最终回读已通过；逐标签取消、空集合及显示映射待专项 |
| DatePicker | 只读面板、实际日历年月及 date title | 跨年及跨月只读面板与直接输入+Tab已实测；特殊本地化及禁用日期专项待验证 |
| TimePicker | 时分秒 data-type/value、滚动及组件确认 | 真实只读面板；禁用时间、特殊格式专项待验证 |
| DateTimePicker | 日期子面板+时分秒+内部确认 | 真实跨月日期时间链路；自定义格式未完成 |
| RangePicker | 两端定位及 date-range 回读 | 日期范围与只读日期时间范围均实测通过；任意远距离范围与禁用范围专项待验证 |
| Drawer | 目标页 scope、动画后特征等待、视口外操作、限定回读 | 真实标准 Drawer，两组数据，同会话开关及重新打开；列表三个 Select 及日期范围两端原值不变 |
| Modal | 通用作用域和单次 click/wait 可表达 | 真实 Table 详情 Modal 打开及关闭两次通过；Drawer 内嵌套 Modal 待专项 |
| Table | 可用稳定行 CSS 和相对定位描述行内动作 | 真实查询按钮与实际唯一行 CSS 定位、行内详情操作已两次通过；任意动态行键参数化及分页待专项 |
| Checkbox/Radio/Switch | 保留原有 check/uncheck | 历史回归；真实 Ant P1 专项未做 |
| TreeSelect/Cascader/Tabs/AutoComplete/Pagination | 暂无专用新增组件契约 | 未实现或未专项验证 |
| Upload/Transfer/Slider/RichText | 不在范围 | 不支持本轮验收 |

定位策略包含 role/name（旧配置）、CSS、ID、testid、placeholder、表单 label 相对定位、局部匿名 role、同作用域备用定位；原生探针与契约测试通过，非 CSS 的所有策略未分别进行真实 Ant 全链路验收。

目前保留同页完整快照及 URL 检查，新增 CLI/完整及局部 Snapshot/Batch/组件耗时统计。虚拟滚动存在较高 CLI 调用成本，未设置脱离业务的性能阈值；不得宣称内网实际提效。需要以真实试点数据进一步优化。最终状态参见 build-test-v033.md。
