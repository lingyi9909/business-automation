# Business Automation V0.3.4 R44—R47 定向整改报告

审核基线：9362830df66109398e08cb5d31fc25be83abbbdb（Tree d19772a2bbc6dfbbae2c2d80dc584a3141f98533）。本地基线提交 d7e4d9f1abada55da5f99ea51c601226d9c2ad12 的代码树与审核基线一致。研发分支 feature/m02-deterministic-runner，PR #1，不合并 main。版本0.3.4。实际环境 Mac Node26.0.0、OpenCode2.3.0、agent-browser0.45.0、Chrome、Ant Design5.27.6、React18.3.1。Ant/React 仍为独立测试依赖。

## R44—R47 实际根因及整改

- R44：实际原生探针发现 Ant Modal 内容可见时外层仍有 ant-zoom-appear-prepare 等进入动画类；关闭后 DOM 保留，外层 display:none。旧代码以可见作为可操作条件，单次点击后被动等待，不能识别尚在动画或事件未生效。整改中长原生等待方案曾发生 close-row-modal CLI_TIMEOUT，未计为通过；改为已验证 readyScope、实际可见/动画状态短轮询，只有仍打开且稳定且控件可用才有限重试（最多3次），不提高阶段超时。独立审核原偶发失败的具体事件时序没有原始轨迹，不能断言其唯一根因已被逐帧证明。最终实际重复压力全部一次关闭。
- R45：结构校验忽略父 scope，编译器覆盖字段 scope，备用定位递归未继承有效 scope；统一校验和编译、相对组合及作用域内备用，编译不修改原资产。真实 Ant 非搜索匿名 combobox 原生 is visible=false，但 aria-controls 存在；只允许唯一辅助节点读取关联，不放宽写操作。禁止前导兄弟组合器逃逸。三个独立探针及新增跨范围负例通过，真实匿名字段级定位及 fallback 进入完整业务。
- R46：Select 使用实际 aria-controls；Picker 原生 DOM 探针未发现 aria-controls，因此使用无外来面板→点击目标→唯一新面板及已验证目标活动状态 ownerCss；日期导航、时间与确认前核对归属。隐藏面板不作为目标，多可见候选停止。禁用日期、禁用时间、真实虚拟选项遮挡均专项验证，实际非目标字段不变。遮挡当前返回 CLI_FAILED，不伪称已细分全部 CLI 底层诊断。
- R47：原生 CLI 分类统计；同范围重复计数合并到 Native Batch；同一已确认 scoped view 的相邻阶段复用上一快照，同时检查 URL、当前特征，局部角色定位仍捕获当前子树。虚拟滚动按实测容器128px逐次滚动、保持限次和唯一选项验证。时分秒读取实际已选中 class，避免固定400ms等待，有界恢复。保留字段实际回读、面板归属与最终确认。

## 最终代码回归与真实验收

| 测试 | 结果 |
|---|---|
| 默认全量（串行） | 323 项，256 通过，0 失败，67 跳过（含14项显式原生专项） |
| 历史实际 CLI | 6/6 |
| 两组完整真实 Ant 数据各连续3次 | 6/6 |
| 真实 Ant 重复开关专项（另计） | 1/1，82阶段全部完成 |
| 真实 Ant 异常负例 | 6/6 |
| 去重覆盖 | 323项，270通过，0失败，53历史平台跳过 |
| 含额外重复执行的合计 | 328次测试执行，275通过，0失败，53跳过（默认跳过的原生项目已另跑） |
| OpenCode debug agents | exit 0，business-browser 已发现 |
| 原 src/dist/examples/opencode.json/旧探索登录辅助程序 | Git diff 无改动 |

实际命令（分别串行，CLI 变量使用本机实际绝对路径）：见 opencode-v034.md。最终代码使用 BA_V034_SCOPED=1、BA_V034_ROUNDS=3 完成六次；BA_V034_OVERLAYS=10 与 test-name-pattern=business 0 完成开关压力。默认回归清除原生环境变量。未并行争抢桌面焦点。所有实测退出码0。

| 轮次 | 数据组 | 状态 | 业务/列表回读 | 程序ms | CLI | 浏览器指令 | 完整/局部快照 | Batch | 内部模型 |
|---|---|---|---|---:|---:|---:|---|---:|---:|
| 1 | 0 | FORM_READY | 16/16、5/5 | 29226 | 1044 | 1368 | 52/4 | 222 | 0 |
| 1 | 1 | FORM_READY | 16/16、5/5 | 28139 | 1096 | 1420 | 52/4 | 225 | 0 |
| 2 | 0 | FORM_READY | 16/16、5/5 | 27761 | 1047 | 1368 | 51/4 | 220 | 0 |
| 2 | 1 | FORM_READY | 16/16、5/5 | 29284 | 1094 | 1418 | 52/4 | 225 | 0 |
| 3 | 0 | FORM_READY | 16/16、5/5 | 27686 | 1044 | 1365 | 51/4 | 220 | 0 |
| 3 | 1 | FORM_READY | 16/16、5/5 | 29524 | 1089 | 1410 | 51/4 | 223 | 0 |

R44 压力：82/82阶段；普通 Modal、Drawer、Drawer内Modal各10次开及10次关，含初始流程共32次关闭，全部 attempts=1；最终FORM_READY，16/16及5/5一致，程序60619ms。

| R46 真实负例 | 实际诊断 | 非目标字段 |
|---|---|---|
| foreign-select | DROPDOWN_FOREIGN_OPEN | 未改动 |
| foreign-picker | POPUP_FOREIGN_OPEN | 未改动 |
| multi-picker | DROPDOWN_SCOPE_AMBIGUOUS | 未改动 |
| disabled-date | PICKER_DATE_DISABLED | 未改动 |
| disabled-time | PICKER_TIME_DISABLED | 未改动 |
| covered-virtual | CLI_FAILED | 未改动 |

## 同一应用、同数据、同CLI实测性能

基线工作树由上述准确 V033 Tree 建立，只复制 V034 最终 fixture app.jsx（字节一致，未修改旧运行时/旧资产/旧测试），同一 Ant 依赖、CLI0.45.0、Mac、Chrome、相同16字段数据及正常业务链路。基线两次均 FORM_READY，最终两组分别3次，采用分组平均。V034 启用更严格字段级匿名及备用定位、浮层归属及实际选中状态；因此不是删减验证后的性能。

| 指标 | 数据组0 V033 | 数据组0 V034均值 | 下降 | 数据组1 V033 | 数据组1 V034均值 | 下降 |
|---|---:|---:|---:|---:|---:|---:|
| 程序耗时ms | 37172 | 28224.3 | 24.1% | 39295 | 28982.3 | 26.2% |
| CLI调用 | 1118 | 1045.0 | 6.5% | 1156 | 1093.0 | 5.4% |
| 浏览器指令 | 1366 | 1367.0 | -0.1% | 1411 | 1416.0 | -0.4% |
| 完整Snapshot | 68 | 51.3 | 24.5% | 67 | 51.7 | 22.9% |
| 局部Snapshot | 0 | 4.0 | — | 0 | 4.0 | — |
| Batch | 134 | 220.7 | -64.7% | 145 | 224.3 | -54.7% |
| 虚拟选择ms | 5288 | 3090.3 | 41.6% | 7054 | 3901.0 | 44.7% |
| 日期时间范围ms | 5994 | 3127.0 | 47.8% | 6069 | 3141.3 | 48.2% |

负下降表示增加。浏览器指令总量基本持平，Batch 增加用于合并读取、实际局部 Snapshot 与面板归属核对，完整 Snapshot 和程序耗时减少。未承诺内网固定耗时。

### CLI 进程调用分类（最终6次平均）

| 类别 | 数据组0 | 数据组1 |
|---|---:|---:|
| batch | 220.7 | 224.3 |
| click | 49.0 | 52.0 |
| fill | 1.0 | 1.0 |
| get.attr | 22.0 | 22.0 |
| get.count | 324.3 | 343.3 |
| get.text | 1.0 | 3.0 |
| get.url | 46.0 | 46.0 |
| get.value | 12.0 | 12.0 |
| hover | 1.0 | 1.0 |
| is.enabled | 5.0 | 5.0 |
| is.visible | 312.0 | 326.3 |
| open | 1.0 | 1.0 |
| scroll | 8.0 | 11.0 |
| scrollintoview | 42.0 | 45.0 |

## 尚未实现或验证

真实 Windows Node24/内网 agent-browser 版本、内网私有模型自主探索及真实资产闭环仍待实际环境复验；53历史平台跳过不算Windows验收。特殊本地化日期、非标准面板关系、超远多面板范围、任意表格动态行键/分页、逐标签取消及多选映射、非搜索键盘策略等前轮边界不扩大研发。TreeSelect/Cascader/Upload等不在本轮。可提交 R44—R47 独立复审，不能代替独立审核结论或真实内网验收。

不保存、不提交、不审批，不修改 Code-Harness，不引入浏览器旁路或运行依赖。

## 最终实测结构化证据

以下仅为合成测试业务报告，剔除任务/会话标识及配置摘要。

### 完整业务 1 / 数据0

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1044,
    "browserCommands": 1368,
    "snapshots": 56,
    "batches": 222,
    "readbacks": 48,
    "cliElapsedMs": 14169,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 772
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 771
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 906
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1112
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3085
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2207
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 915
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1009
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 305
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1810
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1695
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1111
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3125
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 222,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 323,
      "is.visible": 311,
      "get.attr": 22,
      "scrollintoview": 42,
      "scroll": 8,
      "hover": 1,
      "get.text": 1,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 29226,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 完整业务 2 / 数据1

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1096,
    "browserCommands": 1420,
    "snapshots": 56,
    "batches": 225,
    "readbacks": 48,
    "cliElapsedMs": 11926,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 761
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 761
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 909
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1109
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3900
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2207
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 910
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1199
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 305
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1798
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2109
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1135
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3128
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 225,
      "get.url": 46,
      "is.enabled": 5,
      "click": 52,
      "get.count": 345,
      "is.visible": 327,
      "get.attr": 22,
      "scrollintoview": 45,
      "scroll": 11,
      "hover": 1,
      "get.text": 3,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 28139,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 完整业务 3 / 数据0

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1047,
    "browserCommands": 1368,
    "snapshots": 55,
    "batches": 220,
    "readbacks": 48,
    "cliElapsedMs": 12749,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 761
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 757
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 925
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1105
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3099
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2221
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 910
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1002
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 303
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1779
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1705
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1126
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3116
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 220,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 326,
      "is.visible": 313,
      "get.attr": 22,
      "scrollintoview": 42,
      "scroll": 8,
      "hover": 1,
      "get.text": 1,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 27761,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 完整业务 4 / 数据1

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1094,
    "browserCommands": 1418,
    "snapshots": 56,
    "batches": 225,
    "readbacks": 48,
    "cliElapsedMs": 13191,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 769
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 752
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 910
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1122
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3898
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2207
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 915
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1185
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 305
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1804
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2084
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1128
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3136
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 225,
      "get.url": 46,
      "is.enabled": 5,
      "click": 52,
      "get.count": 343,
      "is.visible": 327,
      "get.attr": 22,
      "scrollintoview": 45,
      "scroll": 11,
      "hover": 1,
      "get.text": 3,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 29284,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 完整业务 5 / 数据0

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1044,
    "browserCommands": 1365,
    "snapshots": 55,
    "batches": 220,
    "readbacks": 48,
    "cliElapsedMs": 12767,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 756
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 764
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 899
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1118
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3087
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2188
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 908
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1011
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 307
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1790
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1706
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1117
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3140
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 220,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 324,
      "is.visible": 312,
      "get.attr": 22,
      "scrollintoview": 42,
      "scroll": 8,
      "hover": 1,
      "get.text": 1,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 27686,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 完整业务 6 / 数据1

~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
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
      "stage": "stable",
      "parameter": "remarks",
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
      "stage": "pick-editable-date",
      "parameter": "editable-date",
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
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
      "parameter": "datetime-range",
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
      "parameter": "remarks",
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
      "parameter": "editable-date",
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
    },
    {
      "stage": "verify",
      "parameter": "datetime-range",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "metrics": {
    "cliCalls": 1089,
    "browserCommands": 1410,
    "snapshots": 55,
    "batches": 223,
    "readbacks": 48,
    "cliElapsedMs": 13646,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 755
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 755
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 920
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1101
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3905
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2212
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 910
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1198
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 301
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1827
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2094
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1118
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3160
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 223,
      "get.url": 46,
      "is.enabled": 5,
      "click": 52,
      "get.count": 342,
      "is.visible": 325,
      "get.attr": 22,
      "scrollintoview": 45,
      "scroll": 11,
      "hover": 1,
      "get.text": 3,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 17,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 29524,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 重复开关
~~~json
{
  "status": "FORM_READY",
  "completedStages": [
    "navigate",
    "query-table",
    "open-row-modal",
    "close-row-modal",
    "open-drawer",
    "close-drawer",
    "reopen-drawer",
    "nested-open-0",
    "nested-close-0",
    "drawer-close-0",
    "modal-open-0",
    "modal-close-0",
    "drawer-open-0",
    "nested-open-1",
    "nested-close-1",
    "drawer-close-1",
    "modal-open-1",
    "modal-close-1",
    "drawer-open-1",
    "nested-open-2",
    "nested-close-2",
    "drawer-close-2",
    "modal-open-2",
    "modal-close-2",
    "drawer-open-2",
    "nested-open-3",
    "nested-close-3",
    "drawer-close-3",
    "modal-open-3",
    "modal-close-3",
    "drawer-open-3",
    "nested-open-4",
    "nested-close-4",
    "drawer-close-4",
    "modal-open-4",
    "modal-close-4",
    "drawer-open-4",
    "nested-open-5",
    "nested-close-5",
    "drawer-close-5",
    "modal-open-5",
    "modal-close-5",
    "drawer-open-5",
    "nested-open-6",
    "nested-close-6",
    "drawer-close-6",
    "modal-open-6",
    "modal-close-6",
    "drawer-open-6",
    "nested-open-7",
    "nested-close-7",
    "drawer-close-7",
    "modal-open-7",
    "modal-close-7",
    "drawer-open-7",
    "nested-open-8",
    "nested-close-8",
    "drawer-close-8",
    "modal-open-8",
    "modal-close-8",
    "drawer-open-8",
    "nested-open-9",
    "nested-close-9",
    "drawer-close-9",
    "modal-open-9",
    "modal-close-9",
    "drawer-open-9",
    "stable",
    "choose-org",
    "choose-type",
    "choose-status",
    "choose-async-org",
    "choose-virtual-org",
    "choose-tags",
    "choose-linked",
    "pick-date",
    "pick-editable-date",
    "pick-time",
    "pick-datetime",
    "pick-range",
    "pick-datetime-range",
    "verify"
  ],
  "metrics": {
    "cliCalls": 2564,
    "browserCommands": 3451,
    "snapshots": 237,
    "batches": 604,
    "readbacks": 48,
    "cliElapsedMs": 25919,
    "identityChecks": 0,
    "fullSnapshots": 223,
    "localSnapshots": 14,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 771
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 752
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 909
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1109
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3081
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2211
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 919
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1017
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 308
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1801
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1696
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1139
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3119
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 604,
      "get.url": 146,
      "is.enabled": 35,
      "click": 109,
      "get.count": 762,
      "is.visible": 820,
      "get.attr": 22,
      "scrollintoview": 42,
      "scroll": 8,
      "hover": 1,
      "get.text": 1,
      "fill": 1,
      "get.value": 12
    },
    "reusedSnapshots": 57,
    "overlayTransitions": [
      {
        "stage": "close-row-modal",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "close-drawer",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-0",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-0",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-0",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-1",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-1",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-1",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-2",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-2",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-2",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-3",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-3",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-3",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-4",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-4",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-4",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-5",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-5",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-5",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-6",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-6",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-6",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-7",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-7",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-7",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-8",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-8",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-8",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "nested-close-9",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "drawer-close-9",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "modal-close-9",
        "attempts": 1,
        "observations": [
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 60619
}
~~~

### 真实负例
~~~json
[
  {
    "mode": "foreign-select",
    "status": "STOPPED",
    "failedStep": {
      "phase": "choose-type",
      "step": "type.open",
      "code": "DROPDOWN_FOREIGN_OPEN"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 0
    },
    "modelCalls": 0
  },
  {
    "mode": "foreign-picker",
    "status": "STOPPED",
    "failedStep": {
      "phase": "pick-date",
      "step": "actions",
      "code": "POPUP_FOREIGN_OPEN"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 1
    },
    "modelCalls": 0
  },
  {
    "mode": "multi-picker",
    "status": "STOPPED",
    "failedStep": {
      "phase": "pick-date",
      "step": "actions",
      "code": "DROPDOWN_SCOPE_AMBIGUOUS"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 2
    },
    "modelCalls": 0
  },
  {
    "mode": "disabled-date",
    "status": "STOPPED",
    "failedStep": {
      "phase": "pick-date",
      "step": "date.date.header",
      "code": "PICKER_DATE_DISABLED"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 1
    },
    "modelCalls": 0
  },
  {
    "mode": "disabled-time",
    "status": "STOPPED",
    "failedStep": {
      "phase": "pick-time",
      "step": "time.time.hour",
      "code": "PICKER_TIME_DISABLED"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 1
    },
    "modelCalls": 0
  },
  {
    "mode": "covered-virtual",
    "status": "STOPPED",
    "failedStep": {
      "phase": "choose-virtual-org",
      "step": "virtual-org.option",
      "code": "CLI_FAILED"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "date": "",
      "editable": "",
      "time": "",
      "pickerCount": 0
    },
    "modelCalls": 0
  }
]
~~~
