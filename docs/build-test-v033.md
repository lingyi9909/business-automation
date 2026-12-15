# V0.3.3 扩展研发最终测试记录（核心链路通过，完整 P0 边界尚未全部验收）

## 本次扩展结果（优先于下方历史阶段记录）

新增真实 Table 查询、稳定行详情 Modal 开关、Drawer 重复打开关闭、预置多选标签清除并重建、单行受控 Input 清空、直接日期输入、只读日期时间范围。真实 Ant Design 5.27.6、React 18.3.1、agent-browser 0.45.0、Mac Node26.0.0、OpenCode 2.3.0。原生探针另见 native-cli-v033.md。

| 最终代码测试（分别执行） | 结果 |
|---|---|
| 默认全量，串行 | 313 项，252 通过，0 失败，61 跳过（含8项原生用例） |
| 历史原生 CLI 专项 | 6/6 通过 |
| 真实 Ant 完整业务专项 | 2/2 通过 |
| 去重合计 | 313 项，260 通过，0 失败，53 历史平台跳过 |

| 业务数据组 | 状态 | 最终字段 | 列表区原值 | 程序 ms | CLI | 浏览器指令 | 完整/局部快照 | Batch | 内部模型 |
|---|---|---|---|---:|---:|---:|---|---:|---:|
| 0 | FORM_READY | 16/16 | 5/5 | 35868 | 1118 | 1366 | 68/0 | 134 | 0 |
| 1 | FORM_READY | 16/16 | 5/5 | 37774 | 1162 | 1419 | 68/0 | 146 | 0 |

原生 CLI 全量测试分开串行，避免桌面焦点争用。两次测试均检查列表三个 Select、日期范围两端未变化；执行结果保留独立会话，测试完成后清理。没有业务保存、提交或审批。下拉动画竞态通过有界重定位与实际选值核对修正；容器计数后消失只在重新确认数量为0时判定关闭。受控输入清空的暂态值曾在最终回读失败，通过真实探针确认 End、Shift+Home、Backspace 生效，复测两次16字段完整通过。不将失败测试计作通过。

尚未全面验收：嵌套 Modal、动态 Table 行键/分页、故意遮挡与多可见浮层负例、禁用日期时间及范围页面表现、特殊本地化与远距离范围、逐标签取消/空集合/多选映射、非搜索式键盘策略。其他 P1 组件待专项。Windows Node24、内网 CLI 及真实业务/私有模型闭环仍待实测。实际 CLI 次数偏高，不能宣称内网提效。以更新后的 component-matrix-v033.md 为准。

## 以下为历史13字段阶段记录（不代表当前最新结果）

# V0.3.3 R38—R43 阶段研发报告（候选，尚非完整 P0 验收）

基线 52b9e6d63bbc21db50ceeef207003756b6c48b68。研发分支 feature/m02-deterministic-runner，PR #1，不合并 main。测试为 Mac Node26.0.0、OpenCode 2.3.0、agent-browser 0.45.0、Chrome、真实 Ant Design 5.27.6、React 18.3.1。Ant/React 为 fixtures/v033 独立开发测试依赖，不进入执行器运行依赖。

## 已完成的开发与验证

- R38：统一 role/name、ID、testid、placeholder、CSS、表单项 label 相对定位、局部匿名角色、同作用域备用策略。原生探针及配置测试通过；真实 Ant 匿名 Select 与 Drawer 相对 CSS/label 定位成功。其他定位组合仍需专项覆盖。
- R39：page.scope、Drawer 同 URL 打开等待、作用域内选择及回读、关联 Portal。两次链路确认列表区原值未变。重复开关、嵌套 Modal、复杂并行浮层仍未充分验收。
- R40：原生 select 和固定 choose 保留；dynamic-select 新增实际可视选项 title、异步搜索、aria-controls 关联、指定列表有限虚拟滚动、多选集合、基于 aria-activedescendant 的精确键盘选择；点击失败前后检查实际选中值，不盲目重复。多选预置标签取消/清空、特殊虚拟列表及非搜索式键盘场景待专项。
- R41：只读 DatePicker、TimePicker、DateTimePicker、日期 RangePicker 真实操作，跨月/年、时分秒、内部确认和实际回读。datetime-range 面板、任意远距离范围、直接输入及特殊格式/本地化、禁用时间日期的完整专项待补。
- R42：统一定位和组件操作函数、输入/数字/复杂 Select/picker/Drawer 主链路；Table 行操作、Modal 关闭及完整 P0 组件矩阵尚未全部验收。不是完整 P0 PASS。
- R43：AGENTS、Agent、探索/执行 Skill、版本及契约更新；保留 inspect 就绪闭环及历史资产兼容。内网私有模型自主沉淀尚未实测。

## 实际测试证据

| 测试 | 结果 |
|---|---|
| 串行全量（含 6 个 V032 原生及 2 个 V033 真实 Ant） | 305 项，252 通过，0 失败，53 历史平台跳过 |
| 新增定位与输入契约专项（另行执行） | 8/8 通过 |
| 加强列表区独立断言后重复真实 Ant 完整链路 | 2/2 通过 |
| OpenCode debug agents | exit 0，发现 business-browser |
| 项目版本 status | 0.3.3 |
| 原 src/dist/examples/权限及旧探索辅助脚本 | 未修改 |

命令：BA_V032_NATIVE_CLI=实际路径 BA_V033_NATIVE_CLI=实际路径 node --test --test-concurrency=1 tests/*.test.mjs（全量首次执行时新契约测试尚未落盘）；另执行 node --test tests/business-locator-v033.test.mjs（8项）；最后再次执行 BA_V033_NATIVE_CLI=实际路径 node --test tests/business-runtime-v033-native.test.mjs（2项，已增强列表区断言）。原生测试串行，避免多个有界浏览器同时争用桌面焦点。先前并行测试出现 CLI_TIMEOUT、浮层丢失等异常，不隐去；修正阶段截止诊断并串行复测通过。历史平台跳过不能视为 Windows 验收。

## 最终两条真实 Ant 业务执行

| 数据组 | 状态 | 业务最终回读 | 列表区原值 | 程序ms | CLI | 浏览器指令 | 完整/局部快照 | Batch | 内部模型 |
|---|---|---|---|---:|---:|---:|---|---:|---:|
| 0 | FORM_READY | 13/13 | 5/5 | 27560 | 862 | 1054 | 46/0 | 110 | 0 |
| 1 | FORM_READY | 13/13 | 5/5 | 30183 | 908 | 1114 | 47/0 | 123 | 0 |

两次均实际自动登录、导航、Drawer、文本数字、匿名 Select、搜索及键盘、虚拟滚动、多选、联动、四类日期时间操作、最终回读；执行报告保留会话，测试结束由测试清理；未保存、提交、审批。独立读取列表区三个 Select 及日期范围两端仍为原值。以下为两次合成业务实际报告摘要（剔除会话及任务标识）：

### 数据组 0

```json
{
  "status": "FORM_READY",
  "login": "VERIFIED",
  "navigation": "VERIFIED",
  "completedStages": [
    "navigate",
    "open-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "verify"
  ],
  "fields": [
    {
      "stage": "stable",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "stable",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-org",
      "parameter": "org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-type",
      "parameter": "type",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-status",
      "parameter": "status",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-async-org",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-virtual-org",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-tags",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-linked",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-date",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-time",
      "parameter": "time",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-datetime",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-range",
      "parameter": "range",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "type",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "status",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "time",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "range",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "name",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "type",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "status",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "date",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "time",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "failedStep": null,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 862,
    "browserCommands": 1054,
    "snapshots": 46,
    "batches": 110,
    "readbacks": 39,
    "cliElapsedMs": 11134,
    "identityChecks": 0,
    "fullSnapshots": 46,
    "localSnapshots": 0,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 935
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 914
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 924
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1109
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 5286
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2010
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 921
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 952
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 3011
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 3186
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1061
      }
    ]
  },
  "programElapsedMs": 27560,
  "submissionAuthorized": false
}
```

### 数据组 1

```json
{
  "status": "FORM_READY",
  "login": "VERIFIED",
  "navigation": "VERIFIED",
  "completedStages": [
    "navigate",
    "open-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "verify"
  ],
  "fields": [
    {
      "stage": "stable",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "stable",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-org",
      "parameter": "org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-type",
      "parameter": "type",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-status",
      "parameter": "status",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-async-org",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-virtual-org",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-tags",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "choose-linked",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-date",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-time",
      "parameter": "time",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-datetime",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "pick-range",
      "parameter": "range",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "type",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "status",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "time",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "range",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "name",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "type",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "status",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "async-org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "virtual-org",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "tags",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "linked",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "date",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "time",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "datetime",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "failedStep": null,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 908,
    "browserCommands": 1114,
    "snapshots": 47,
    "batches": 123,
    "readbacks": 39,
    "cliElapsedMs": 11902,
    "identityChecks": 0,
    "fullSnapshots": 47,
    "localSnapshots": 0,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 954
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 921
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 903
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1130
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 7071
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 1999
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 920
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1132
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 3095
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 3336
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1048
      }
    ]
  },
  "programElapsedMs": 30183,
  "submissionAuthorized": false
}
```


## 剩余验收与使用限制

详见 component-matrix-v033.md。本候选的核心链路已真实通过，但 R38—R43 整体 P0 验收未完成；不可声称完整正式发布。尤其是 Table/Modal 独立运行、重复 Drawer 打开关闭、多选取消和预置清空、可输入日期时间/禁用日期时间、datetime-range 面板及本地化格式、故意遮挡及多个同时打开浮层的负例尚待覆盖。Windows Node24/实际内网版本、真实业务及模型探索闭环未实测。CLI 数量仍偏高，实际性能收益未验证。不得将合成业务数据当实际内网收益。所有自动化原生 CLI；应用自身 React 渲染不属于自动化注入。不修改 Code-Harness，不增加执行器运行依赖，不合并 main。
