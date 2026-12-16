# M1 Type-Enter 原生技术探针报告

本报告仅能力探针，不是 M3 功能交付。测试真实 Ant Design5.27.6 Select/Drawer/Form/Input，agent-browser0.45.0、Mac Node26，普通 React onSearch/onInputKeyDown/onKeyDownCapture 与虚构异步联动逻辑，页面可见证据与原生 get value/text/is visible/count。测试只通过原生 CLI open/find/focus/fill/type/get/batch/press/close，无 JS 注入/CDP/其他浏览器旁路。

测试夹具 fixtures/v033/m1-probe.jsx 与独立 m1-probe-server.mjs；测试 tests/business-m1-type-probe.test.mjs，设置 BA_M1_NATIVE_CLI 后运行。原确定性 runtime 的 command 白名单不改。

| 项目 | 实际结果 |
|---|---|
| Fill 与 Type | Fill 输入ZZ9，onSearch累计1次；Type清空后输入A01，累计4次，即新增3次；两者普通keydown计数均0 |
| Type --clear | 旧ZZ9被完整替换为A01 |
| Native Batch | focus + type --clear -- B02 + get value，3/3成功，实际B02 |
| 无可见Option及活动项 | 可见Option数0，活动Option匹配数0，焦点唯一 |
| Focus+Enter | Native Batch focus/press，输入B02实际选中B02 - Synthetic Beta |
| 搜索与真实选中 | search value 清空，独立 selection-item 为复合标签，不把输入值当已选中 |
| 联动及Drawer | 自动生成只读Synthetic Beta，Drawer仍可见 |
| 无匹配 | MISSING触发no-match，原真实选中与名称不变 |
| Drawer关闭 | CLOSE触发Drawer关闭，外部列表值unchanged |

首次探针把Type理解为普通keydown，实际两者keydown均0，不能据此承诺依赖逐键keydown的真实内网组件能工作。实际证明Type在本fixture中触发逐字符搜索变化，Enter确实触发组件业务事件。M3应以实际版本探针和内网探索证据为准。该合成业务故意无可见下拉选项，使用实际Ant组件回调实现明确的精确输入协议；不代表标准Ant Select或任意内网组件天生支持直接Enter。真实无匹配不会改选中值，下一步执行器仍须按正式R58进行独立回读/停止。

最终探针CLI 48次，1/1 PASS；早期修正后再次复测结果相同。合成事件及原生回读证据：
~~~json
{
  "events": {
    "before": 0,
    "afterFill": 0,
    "afterType": 0,
    "fillEvents": "",
    "typeEvents": "",
    "afterFillSearch": 1,
    "afterTypeSearch": 4
  },
  "probe": {
    "status": "PASS",
    "calls": 48,
    "evidence": [
      {
        "phase": "fill-vs-type",
        "fillKeyDelta": 0,
        "typeKeyDelta": 0,
        "typeClearValue": "A01",
        "typeSearchDelta": 3,
        "events": ""
      },
      {
        "phase": "native-batch-type",
        "success": true,
        "value": "B02"
      },
      {
        "phase": "exact-input-enter",
        "visibleOptions": 0,
        "activeOptionCount": 0,
        "selected": "B02 - Synthetic Beta",
        "search": "",
        "linked": "Synthetic Beta",
        "drawer": true
      },
      {
        "phase": "no-match",
        "state": "no-match",
        "selectedUnchanged": true,
        "drawer": true
      },
      {
        "phase": "enter-closes-drawer",
        "drawer": false,
        "listUnchanged": true
      }
    ]
  }
}
~~~
