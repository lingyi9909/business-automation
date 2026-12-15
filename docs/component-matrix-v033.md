# V0.3.3 公共组件能力矩阵

验收证据分为实际 Ant 组件执行、原生 CLI 独立探针、自动契约/模拟测试、未验证；不能互相替代。当前使用 Ant 5.27.6 + React 18.3.1，agent-browser 0.45.0、Chrome、Mac Node26；实际内网 Windows Node24 未验证。

| 能力 | 已开发 | 验证及剩余限制 |
|---|---|---|
| Input/InputNumber | 复用 fill/value，统一定位 | 两条标准链路的文本、整数金额；空值清空与自定义数字格式尚未专项验收 |
| Select | 原生 select、旧 choose、动态可视选项、搜索、异步、关联 Portal | 真实 Ant 匿名 Select、同名字段、异步搜索；原生及固定枚举历史回归 |
| VirtualSelect | 实际 option title、指定容器有限滚动、重新定位 | 真实 240 项虚拟列表、目标初始未渲染；极端大数据与非 title 选项待覆盖 |
| 键盘 Select | 关联 aria-activedescendant 精确名称后 Enter | 实际 CLI 探针及完整链路中的异步搜索；非搜索型键盘导航未独立验收 |
| MultipleSelect | 选中集合 title 回读，有界恢复，支持已验证清除入口 | 从空集合选择两项已实测；预置标签取消/清空、空集合、显示映射未全部验收 |
| DatePicker | 只读面板、实际日历年月及 date title | 跨年及跨月标准链路；特殊本地化、直接输入策略、禁用日期专项未完成 |
| TimePicker | 时分秒 data-type/value、滚动及组件确认 | 真实只读面板；禁用时间、特殊格式专项待验证 |
| DateTimePicker | 日期子面板+时分秒+内部确认 | 真实跨月日期时间链路；自定义格式未完成 |
| RangePicker | 两端定位及 date-range 回读 | 日期范围标准链路；任意跨多年范围、datetime-range 面板未完整验证 |
| Drawer | 目标页 scope、动画后特征等待、视口外操作、限定回读 | 真实标准 Drawer，两组数据，列表同名 Select 不变；重复开关同会话与关闭专项未完成 |
| Modal | 通用作用域和单次 click/wait 可表达 | 真实测试应用包含 Modal，嵌套 Modal/关闭专项未完成 |
| Table | 可用稳定行 CSS 和相对定位描述行内动作 | 测试应用含真实 Table；通用行查询、分页和行内动作未完成专项，不声称完整 Table 组件验收 |
| Checkbox/Radio/Switch | 保留原有 check/uncheck | 历史回归；真实 Ant P1 专项未做 |
| TreeSelect/Cascader/Tabs/AutoComplete/Pagination | 暂无专用新增组件契约 | 未实现或未专项验证 |
| Upload/Transfer/Slider/RichText | 不在范围 | 不支持本轮验收 |

定位策略包含 role/name（旧配置）、CSS、ID、testid、placeholder、表单 label 相对定位、局部匿名 role、同作用域备用定位；原生探针与契约测试通过，非 CSS 的所有策略未分别进行真实 Ant 全链路验收。

目前保留同页完整快照及 URL 检查，新增 CLI/完整及局部 Snapshot/Batch/组件耗时统计。虚拟滚动存在较高 CLI 调用成本，未设置脱离业务的性能阈值；不得宣称内网实际提效。需要以真实试点数据进一步优化。最终状态参见 build-test-v033.md。
