# V0.3.6-dev.m2 R61—R63 定向整改及复审报告

审核基线 6c1ec960b253fd600134c586cf790b26e68d5483 / Git Tree 550812565a760016159e261bdde9e9cb10df51dd。版本仍为 0.3.6-dev.m2，编译契约 v2-m2.2。仅 R61—R63，未开始 M3，不修改 Code-Harness，不合并 main。测试环境 Mac Node26.0.0、agent-browser0.45.0、真实 Chrome、Ant Design5.27.6、React18.3.1；全部为虚构业务及隔离会话。

## 1. 保留独立审核首次失败事实

以下为审核人提供的原始事实摘录（并非本轮伪造的底层日志）：首次403个场景，349通过、1失败、53历史平台跳过；独立认证证据专项在 tests/business-knowledge-m2-auth-evidence-native.test.mjs 第44行 open 阶段 CLI_TIMEOUT，当时预算5000ms；不改代码单独复测通过，探索16次、认证124次、退出22次。原始 reviewer 机器的进程/Chrome启动诊断及 stderr 未提供，无法确认具体启动子阶段；本报告不抹去首次失败，不声称已复现同一冷启动延迟。

R61 审核配置 readyScope = section[data-testid="list"] section[data-testid="records"]，错误编译为 section[data-testid="list"] section[data-testid="list"] section[data-testid="records"]；正确命中1，错误命中0，连续7次状态检查失败，m2-006/wait CLI_TIMEOUT。

## 2. R61 根因、修复及验收

根因 page() 将 descendant.scope 与 readyScope 同时前缀拼接。根据已审核设计的 readyScope 不重复拼接约束，统一澄清 readyScope 在 root/descendant/portal 均为实际验证过的 document-level 完整选择器，原样传递；仅 descendant.scope 相对 parent 逐层组合，feature/字段 locator 相对有效 scope；Portal 独立挂载，parent 仍校验实际状态。没有使用 startsWith/includes 或其他字符串猜测。编译契约版本增加至 v2-m2.2，V2 摘要改变，旧确认不能沿用；V1 十文件摘要和编译保持不变。旧 V2 若错误保存了相对 readyScope，须用原实际探索证据局部转换为完整选择器，不要求全量探索。Schema、Workspace 持久化格式不变。

V2 pageReady 额外确认实际当前 scope 唯一可见；原父链、feature、overlay/readyScope 检查不取消，最终回读后重新检查。waitPage 不增加预算；只有阶段预算实际耗尽时才将终止的超时归类 PAGE_FEATURE_MISMATCH，仍立即停止。V1 分支保持原语义。

真实 Ant fixture：List 下 Records Tab、再下 Table；Records.readyScope 是审核提出的完整路径；Table.readyScope 为完整三级路径加 data-ready=true，实际异步状态600ms 后就绪；外部重复 Records/Table 同名且 decoy 已就绪；Drawer/Modal/Popup 独立 Portal。两组完整业务复用公共路径、页面及组件。

| 业务 | 状态 | 阶段 | 最终字段 | 列表原值 | CLI | Snapshot | 程序 ms |
|---|---|---:|---:|---|---:|---:|---:|
| a | FORM_READY | 18/18 | 5/5 | 不变 | 1184 | 135 | 13491 |
| b | FORM_READY | 18/18 | 5/5 | 不变 | 1184 | 135 | 14629 |

实际定位证明：两个同名 Records 区域，目标完整 scope 命中1，目标 table readyScope 命中1，Drawer 位于 List DOM 子树内的命中数0。两组均模型0、没有保存/提交/审批。

| 负例 | 实际状态 | 停止阶段/诊断 | 写入 |
|---|---|---|---|
| not-ready | target table=1, target ready=0, foreign ready=1, drawer=0 | m2-007/wait: PAGE_FEATURE_MISMATCH | 0（列表原值不变） |
| container-lost | target table=0, target ready=0, foreign ready=1, drawer=1 | m2-020/pageAfter: PAGE_NOT_READY | 1（列表原值不变） |

## 3. R62 启动预算及实际会话负例

审核首次失败来自 probe 的 5 秒 open 预算与原 runtime 15 秒 native 上限不一致。首次 open 包含启动进程、Chrome 初始化、导航，普通已建立会话操作不能代表它的耗时。本轮以共享 NATIVE_OPEN_BUDGET_MS=15000 对齐原执行器，普通探索命令仍5000ms；生产普通命令上限仍原15000ms。没有自动重试 open/login，没有延长 R61 阶段等待。实际三轮独立进程/会话均通过；本次实测 open 均低于5秒，不能据此断言原失败一定是浏览器冷启动。每轮实际探索生成精确证据，再验证独立认证与同会话退出。

| 连续运行 | 探索 open ms | 探索 CLI | 确定性登录 CLI | 退出 CLI | 证据链 |
|---|---:|---:|---:|---:|---|
| 1 | 2763 | 16 | 140 | 26 | PASS |
| 2 | 2914 | 16 | 140 | 26 | PASS |
| 3 | 2657 | 16 | 140 | 26 | PASS |

每轮额外两个独立认证任务，在真实 fixture 通过原生点击触发登录状态失效（回到登录页）或非预期页面（仍有退出入口，但 home 特征消失）。执行器在 logout 前先核对失效/页面状态；分别返回 LOGIN_EXPIRED / AUTH_PAGE_NOT_READY，真实退出 click=0，receipt 一次消费且不可重复使用。保持错误摘要、不同地址、CLI 版本、证据哈希和退出 receipt 校验。失效是虚构应用真实 UI 状态转换，非内网服务器 token 验证。没有失败后的重登录或绕过。

## 4. R63 性能基线（非阻塞）

独立审核基线：A=13532ms/1008 CLI/133 Snapshot；B=13666ms/1007 CLI/133 Snapshot。此次新增多层 readyScope、同名区域和当前容器/最终状态校验，场景强度不同；不将耗时或 CLI 变化称作同条件优化结果。当前报告按实际 phase 取差值，component 为 field 子集；失败清理计入当时 phase，成功业务保留会话。计数为实际 native 进程调用/批内命令，不计测试额外读取。

| 业务 | 阶段类别 | CLI | Snapshot (全/局部) | Batch | 浏览器指令 | 回读 | ms |
|---|---|---:|---:|---:|---:|---:|---:|
| a | authentication | 216 | 34 (12/22) | 60 | 310 | 0 | 4209 |
| a | navigation | 635 | 70 (29/41) | 86 | 791 | 0 | 5980 |
| a | field | 243 | 23 (11/12) | 40 | 311 | 5 | 2670 |
| a | readback | 45 | 4 (2/2) | 10 | 64 | 5 | 317 |
| a | final | 45 | 4 (2/2) | 10 | 64 | 5 | 312 |
| b | authentication | 216 | 34 (12/22) | 60 | 310 | 0 | 5833 |
| b | navigation | 635 | 70 (29/41) | 86 | 791 | 0 | 5641 |
| b | field | 243 | 23 (11/12) | 40 | 311 | 5 | 2519 |
| b | readback | 45 | 4 (2/2) | 10 | 64 | 5 | 316 |
| b | final | 45 | 4 (2/2) | 10 | 64 | 5 | 317 |

| 业务 | 独立 count | 独立 visible | Batch | 全/局部 Snapshot | dynamic-select CLI/ms | picker CLI/ms |
|---|---:|---:|---:|---:|---:|---:|
| a | 451 | 457 | 206 | 56/79 | 36/749 | 10/310 |
| b | 451 | 457 | 206 | 56/79 | 36/757 | 10/302 |

主要调用来源（实测两组一致）：导航635/1184=53.6%，认证216/1184=18.2%，字段阶段243/1184=20.5%，读回及最终各45/1184。独立 count451 + visible457 = 908/1184=76.7%（不包含 batch 内读操作）；206次 native batch 共贡献多条命令，总 browserCommands=1540。135次 snapshot 中56全量、79局部，认证34、导航70、字段23、读回/最终各4。业务即时/阶段汇总/最终实际回读共15次，保留全部。Select+Picker 操作本身共46 CLI，仅占3.9%，在此简单 fixture 不构成最大瓶颈，不能外推到虚拟长列表/复杂日期。

下一阶段方向：优先合并同一稳定作用域的 count/visible/feature 只读请求，在已观察到页面转换/DOM状态变更或操作前后重新验证；role-only scoped snapshot 需要保持引用新鲜，不能跨 DOM 变化缓存 @eN。考虑复用同一状态观察周期的 URL 和父链证明，保留就绪和唯一性要求。动态组件、虚拟遮挡、日期策略随 M3/M5 独立测量同数据同 CLI 版本，先建立可比基线。此轮不删必要回读、不放宽 scope、不降低状态检查次数来追求数字。

## 5. 回归与交付

| 测试 | 结果 |
|---|---|
| 默认全量 | 403项：322通过、0失败、81跳过 |
| M2 真实浏览器 | 10/10（原8+R61两负例） |
| R62 独立认证专项 | 连续3/3（每轮2个实际异常） |
| M1 持久化及迁移 | 原46项包含于默认通过数 |
| 历史迁移后 HTTP 双业务 | 2/2，16/16字段，列表5/5不变 |
| 历史迁移后自签 HTTPS 完整业务/严格拒绝 | 2/2（额外环境） |
| V032/V034 历史原生 | 6/6 + 7/7 |
| M1 Type 实际探针/可信 HTTPS | 1/1 + 1/1 |
| M2 自签 HTTPS 独立登录退出 | 1/1（额外环境） |
| 默认用例去重 | 403项：350通过、0失败、53历史平台跳过 |
| 含额外 HTTPS 三个场景 | 406场景：353通过、0失败、53跳过 |
| 再含 R62 两次重复执行 | 408次场景执行：355通过、0失败、53跳过 |

本轮在固定测试代码下执行；所有列出的最终测试退出码0。M1/M2/旧 V1 普通执行回归保留。普通 V2 run/inspect/logout 仍拒绝，M3/M4/M5 未开放；原 Ant 隐藏 Checkbox 缺口仍保留。Windows Node24、真实内网未实测；未重跑历史10轮 overlay 压力。保留基线 build-test-v036-m2.md，不用本轮成功覆盖原审核首次失败。

## 6. 实际证据（会话、任务标识省略）

### M2 业务 a
~~~json
{
  "systemId": "m2-demo",
  "businessId": "register-a",
  "configDigest": "27aec376978617fed1da90f0ea73d89d33974a7d8af3a6f081271f2fe25e15ba",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
  "completedStages": [
    "m2-001",
    "m2-002",
    "m2-003",
    "m2-004",
    "m2-005",
    "m2-006",
    "m2-007",
    "m2-008",
    "m2-009",
    "m2-010",
    "m2-011",
    "m2-012",
    "m2-020",
    "m2-021",
    "m2-022",
    "m2-023",
    "m2-024",
    "m2-025"
  ],
  "fields": [
    {
      "stage": "m2-020",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-021",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-022",
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-023",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-024",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "name",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "category",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "date",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "failedStep": null,
  "notExecuted": [],
  "writes": [
    {
      "stage": "m2-020",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-021",
      "parameter": "amount",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-022",
      "parameter": "category",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-023",
      "parameter": "date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-024",
      "parameter": "enabled",
      "result": "ACKNOWLEDGED"
    }
  ],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 1184,
    "browserCommands": 1540,
    "snapshots": 135,
    "batches": 206,
    "readbacks": 15,
    "cliElapsedMs": 11857,
    "identityChecks": 0,
    "fullSnapshots": 56,
    "localSnapshots": 79,
    "components": [
      {
        "stage": "m2-022",
        "kind": "dynamic-select",
        "elapsedMs": 749,
        "cliCalls": 36,
        "browserCommands": 42,
        "snapshots": 2,
        "fullSnapshots": 0,
        "localSnapshots": 2,
        "batches": 4,
        "readbacks": 0,
        "cliElapsedMs": 294,
        "cliKinds": {
          "batch": 4,
          "get.count": 16,
          "is.visible": 9,
          "get.attr": 2,
          "get.url": 1,
          "click": 2,
          "scrollintoview": 2
        }
      },
      {
        "stage": "m2-023",
        "kind": "picker",
        "elapsedMs": 310,
        "cliCalls": 10,
        "browserCommands": 14,
        "snapshots": 1,
        "fullSnapshots": 1,
        "localSnapshots": 0,
        "batches": 3,
        "readbacks": 0,
        "cliElapsedMs": 108,
        "cliKinds": {
          "batch": 3,
          "get.count": 3,
          "is.visible": 2,
          "fill": 1,
          "scrollintoview": 1
        }
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 206,
      "get.count": 451,
      "is.visible": 457,
      "is.enabled": 10,
      "get.attr": 12,
      "get.url": 21,
      "fill": 7,
      "click": 14,
      "get.value": 1,
      "scrollintoview": 3,
      "check": 1
    },
    "phases": [
      {
        "kind": "authentication",
        "stage": "LOGIN",
        "cliCalls": 216,
        "browserCommands": 310,
        "snapshots": 34,
        "fullSnapshots": 12,
        "localSnapshots": 22,
        "batches": 60,
        "readbacks": 0,
        "cliElapsedMs": 4196,
        "elapsedMs": 4209,
        "cliKinds": {
          "open": 1,
          "batch": 60,
          "get.count": 47,
          "is.visible": 80,
          "is.enabled": 8,
          "get.attr": 10,
          "get.url": 5,
          "fill": 3,
          "click": 2
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-001",
        "cliCalls": 27,
        "browserCommands": 37,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 229,
        "elapsedMs": 233,
        "cliKinds": {
          "batch": 6,
          "get.count": 10,
          "is.visible": 9,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-002",
        "cliCalls": 30,
        "browserCommands": 41,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 248,
        "elapsedMs": 250,
        "cliKinds": {
          "batch": 6,
          "get.count": 12,
          "is.visible": 10,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-003",
        "cliCalls": 24,
        "browserCommands": 34,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 5,
        "readbacks": 0,
        "cliElapsedMs": 182,
        "elapsedMs": 182,
        "cliKinds": {
          "batch": 5,
          "get.count": 9,
          "is.visible": 8,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-004",
        "cliCalls": 38,
        "browserCommands": 55,
        "snapshots": 8,
        "fullSnapshots": 3,
        "localSnapshots": 5,
        "batches": 9,
        "readbacks": 0,
        "cliElapsedMs": 432,
        "elapsedMs": 636,
        "cliKinds": {
          "batch": 9,
          "get.count": 15,
          "is.visible": 12,
          "get.url": 1,
          "get.value": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-005",
        "cliCalls": 36,
        "browserCommands": 48,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 298,
        "elapsedMs": 301,
        "cliKinds": {
          "batch": 6,
          "get.count": 15,
          "is.visible": 13,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-006",
        "cliCalls": 42,
        "browserCommands": 54,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 365,
        "elapsedMs": 369,
        "cliKinds": {
          "batch": 6,
          "get.count": 18,
          "is.visible": 16,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-007",
        "cliCalls": 72,
        "browserCommands": 90,
        "snapshots": 8,
        "fullSnapshots": 4,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 543,
        "elapsedMs": 948,
        "cliKinds": {
          "batch": 10,
          "get.count": 33,
          "is.visible": 27,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-008",
        "cliCalls": 52,
        "browserCommands": 63,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 382,
        "elapsedMs": 384,
        "cliKinds": {
          "batch": 7,
          "get.count": 22,
          "is.visible": 21,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-009",
        "cliCalls": 98,
        "browserCommands": 115,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 735,
        "elapsedMs": 899,
        "cliKinds": {
          "batch": 10,
          "get.count": 42,
          "is.visible": 43,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-010",
        "cliCalls": 56,
        "browserCommands": 69,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 448,
        "elapsedMs": 450,
        "cliKinds": {
          "batch": 7,
          "get.count": 24,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-011",
        "cliCalls": 56,
        "browserCommands": 66,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 418,
        "elapsedMs": 419,
        "cliKinds": {
          "batch": 6,
          "get.count": 25,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-012",
        "cliCalls": 104,
        "browserCommands": 119,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 8,
        "readbacks": 0,
        "cliElapsedMs": 742,
        "elapsedMs": 909,
        "cliKinds": {
          "batch": 8,
          "get.count": 48,
          "is.visible": 45,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-020",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 440,
        "elapsedMs": 442,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-021",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 313,
        "elapsedMs": 313,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-022",
        "cliCalls": 73,
        "browserCommands": 90,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 1,
        "cliElapsedMs": 572,
        "elapsedMs": 1025,
        "cliKinds": {
          "batch": 10,
          "get.count": 32,
          "is.visible": 24,
          "get.attr": 2,
          "get.url": 1,
          "click": 2,
          "scrollintoview": 2
        }
      },
      {
        "kind": "field",
        "stage": "m2-023",
        "cliCalls": 47,
        "browserCommands": 62,
        "snapshots": 5,
        "fullSnapshots": 3,
        "localSnapshots": 2,
        "batches": 9,
        "readbacks": 1,
        "cliElapsedMs": 391,
        "elapsedMs": 593,
        "cliKinds": {
          "batch": 9,
          "get.count": 19,
          "is.visible": 17,
          "fill": 1,
          "scrollintoview": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-024",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 297,
        "elapsedMs": 297,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "check": 1
        }
      },
      {
        "kind": "readback",
        "stage": "m2-025",
        "cliCalls": 45,
        "browserCommands": 64,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 10,
        "readbacks": 5,
        "cliElapsedMs": 314,
        "elapsedMs": 317,
        "cliKinds": {
          "batch": 10,
          "get.count": 16,
          "is.visible": 19
        }
      },
      {
        "kind": "final",
        "stage": "FINAL",
        "cliCalls": 45,
        "browserCommands": 64,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 10,
        "readbacks": 5,
        "cliElapsedMs": 312,
        "elapsedMs": 312,
        "cliKinds": {
          "batch": 10,
          "get.count": 16,
          "is.visible": 19
        }
      }
    ],
    "overlayTransitions": [
      {
        "stage": "m2-009",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "m2-012",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 13491,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "27aec376978617fed1da90f0ea73d89d33974a7d8af3a6f081271f2fe25e15ba",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "business",
      "id": "register-a",
      "revision": 1,
      "contentHash": "1c47151ab629ed15e78b7cb44aa79f1ca3a94e64d65990576da03ba7e1659776"
    },
    {
      "kind": "component",
      "id": "amount",
      "revision": 1,
      "contentHash": "998ab1fd9f7e18f13b174a1a5b8c818d1dbe792d7bc2d728f8d43347f3a040dc"
    },
    {
      "kind": "component",
      "id": "category",
      "revision": 1,
      "contentHash": "1f831e921747f2549307c28ff0596809d2551d92bc3d4b655e911b2863008f3f"
    },
    {
      "kind": "component",
      "id": "date",
      "revision": 1,
      "contentHash": "5c8e8821dcd2b4143510f63cdb6544f8ce0a449985f80dca4f31011c59eaa104"
    },
    {
      "kind": "component",
      "id": "enabled",
      "revision": 1,
      "contentHash": "aa5130651c311b98066f5f587e32e72546ff47a7f875fc09086a6ca8dd420744"
    },
    {
      "kind": "component",
      "id": "text",
      "revision": 1,
      "contentHash": "db7ecd06ffd7928d6e58a07118da8331dd666fa91018af9a0c5a02c84daac6cc"
    },
    {
      "kind": "navigation",
      "id": "branch-a",
      "revision": 1,
      "contentHash": "a814ccba01f93a32195e1aa4cc3d759f3f2459489a5af5870c739dc0212c168b"
    },
    {
      "kind": "navigation",
      "id": "common",
      "revision": 1,
      "contentHash": "b629ea49d0c7f0665e60ee8e9c05fa5532a8521da94d66d136a85d6fda9431c8"
    },
    {
      "kind": "page",
      "id": "drawer",
      "revision": 1,
      "contentHash": "ecac54e5e983185afc7e178b986eb0f644df42a6567d78bbd33a085c5eb5f0fa"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "cc95f7f84de88080f5dd9e9dddf977ff08319e58bb5756ac6eec409a544bf72c"
    },
    {
      "kind": "page",
      "id": "hub",
      "revision": 1,
      "contentHash": "b6798b3f20f0453fd945c13cc0ea438d1a340b2b1e6085700f57392ab3567ce2"
    },
    {
      "kind": "page",
      "id": "list",
      "revision": 1,
      "contentHash": "7e20fda98e0f7b6fba68a14f06c6aa2031a4277bbc795bb35ec64c9a79b902d8"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    },
    {
      "kind": "page",
      "id": "modal",
      "revision": 1,
      "contentHash": "1ae112dfdf9e9176bb4c357b41a5736807953003e3f206f633cded4c19af23ea"
    },
    {
      "kind": "page",
      "id": "popup",
      "revision": 1,
      "contentHash": "d68a0e9090a83374e17dc6b2977b8f2c0e662ce9baa84ef34a2ff6f585d9c234"
    },
    {
      "kind": "page",
      "id": "records",
      "revision": 1,
      "contentHash": "d7d42f9c3d4a722e748241369b8cb3b46f05ba43a0d82f92fb0f85c283584cf1"
    },
    {
      "kind": "page",
      "id": "table",
      "revision": 1,
      "contentHash": "7d8f2102ad08c0a6f81f7ccab8ba17198a1aa5865c3c0a91fe7d1e6b63b05775"
    }
  ],
  "stageSources": {
    "m2-001": {
      "asset": {
        "kind": "navigation",
        "id": "common"
      },
      "step": "expand"
    },
    "m2-002": {
      "asset": {
        "kind": "navigation",
        "id": "common"
      },
      "step": "hub"
    },
    "m2-003": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "search"
    },
    "m2-004": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "search"
    },
    "m2-005": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "list"
    },
    "m2-006": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "tab"
    },
    "m2-007": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "table"
    },
    "m2-008": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "detail"
    },
    "m2-009": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "detail-close"
    },
    "m2-010": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "add"
    },
    "m2-011": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "note"
    },
    "m2-012": {
      "asset": {
        "kind": "navigation",
        "id": "branch-a"
      },
      "step": "note-close"
    },
    "m2-020": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "field",
      "field": "name"
    },
    "m2-021": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "field",
      "field": "amount"
    },
    "m2-022": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "field",
      "field": "category"
    },
    "m2-023": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "field",
      "field": "date"
    },
    "m2-024": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "field",
      "field": "enabled"
    },
    "m2-025": {
      "asset": {
        "kind": "business",
        "id": "register-a"
      },
      "stage": "final-readback"
    }
  },
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1184,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### M2 业务 b
~~~json
{
  "systemId": "m2-demo",
  "businessId": "register-b",
  "configDigest": "ff1a73c2ade3525cf211796b636ca7a145e0855a8fcdfd9ea5a51b5e6c41153f",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
  "completedStages": [
    "m2-001",
    "m2-002",
    "m2-003",
    "m2-004",
    "m2-005",
    "m2-006",
    "m2-007",
    "m2-008",
    "m2-009",
    "m2-010",
    "m2-011",
    "m2-012",
    "m2-020",
    "m2-021",
    "m2-022",
    "m2-023",
    "m2-024",
    "m2-025"
  ],
  "fields": [
    {
      "stage": "m2-020",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-021",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-022",
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-023",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-024",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "date",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "m2-025",
      "parameter": "name",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "amount",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "category",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "date",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "m2-025",
      "parameter": "enabled",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "failedStep": null,
  "notExecuted": [],
  "writes": [
    {
      "stage": "m2-020",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-021",
      "parameter": "amount",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-022",
      "parameter": "category",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-023",
      "parameter": "date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "m2-024",
      "parameter": "enabled",
      "result": "ACKNOWLEDGED"
    }
  ],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 1184,
    "browserCommands": 1540,
    "snapshots": 135,
    "batches": 206,
    "readbacks": 15,
    "cliElapsedMs": 13020,
    "identityChecks": 0,
    "fullSnapshots": 56,
    "localSnapshots": 79,
    "components": [
      {
        "stage": "m2-022",
        "kind": "dynamic-select",
        "elapsedMs": 757,
        "cliCalls": 36,
        "browserCommands": 42,
        "snapshots": 2,
        "fullSnapshots": 0,
        "localSnapshots": 2,
        "batches": 4,
        "readbacks": 0,
        "cliElapsedMs": 303,
        "cliKinds": {
          "batch": 4,
          "get.count": 16,
          "is.visible": 9,
          "get.attr": 2,
          "get.url": 1,
          "click": 2,
          "scrollintoview": 2
        }
      },
      {
        "stage": "m2-023",
        "kind": "picker",
        "elapsedMs": 302,
        "cliCalls": 10,
        "browserCommands": 14,
        "snapshots": 1,
        "fullSnapshots": 1,
        "localSnapshots": 0,
        "batches": 3,
        "readbacks": 0,
        "cliElapsedMs": 100,
        "cliKinds": {
          "batch": 3,
          "get.count": 3,
          "is.visible": 2,
          "fill": 1,
          "scrollintoview": 1
        }
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 206,
      "get.count": 451,
      "is.visible": 457,
      "is.enabled": 10,
      "get.attr": 12,
      "get.url": 21,
      "fill": 7,
      "click": 14,
      "get.value": 1,
      "scrollintoview": 3,
      "uncheck": 1
    },
    "phases": [
      {
        "kind": "authentication",
        "stage": "LOGIN",
        "cliCalls": 216,
        "browserCommands": 310,
        "snapshots": 34,
        "fullSnapshots": 12,
        "localSnapshots": 22,
        "batches": 60,
        "readbacks": 0,
        "cliElapsedMs": 5830,
        "elapsedMs": 5833,
        "cliKinds": {
          "open": 1,
          "batch": 60,
          "get.count": 47,
          "is.visible": 80,
          "is.enabled": 8,
          "get.attr": 10,
          "get.url": 5,
          "fill": 3,
          "click": 2
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-001",
        "cliCalls": 27,
        "browserCommands": 37,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 201,
        "elapsedMs": 201,
        "cliKinds": {
          "batch": 6,
          "get.count": 10,
          "is.visible": 9,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-002",
        "cliCalls": 30,
        "browserCommands": 41,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 232,
        "elapsedMs": 233,
        "cliKinds": {
          "batch": 6,
          "get.count": 12,
          "is.visible": 10,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-003",
        "cliCalls": 24,
        "browserCommands": 34,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 5,
        "readbacks": 0,
        "cliElapsedMs": 180,
        "elapsedMs": 180,
        "cliKinds": {
          "batch": 5,
          "get.count": 9,
          "is.visible": 8,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-004",
        "cliCalls": 38,
        "browserCommands": 55,
        "snapshots": 8,
        "fullSnapshots": 3,
        "localSnapshots": 5,
        "batches": 9,
        "readbacks": 0,
        "cliElapsedMs": 282,
        "elapsedMs": 484,
        "cliKinds": {
          "batch": 9,
          "get.count": 15,
          "is.visible": 12,
          "get.url": 1,
          "get.value": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-005",
        "cliCalls": 36,
        "browserCommands": 48,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 284,
        "elapsedMs": 284,
        "cliKinds": {
          "batch": 6,
          "get.count": 15,
          "is.visible": 13,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-006",
        "cliCalls": 42,
        "browserCommands": 54,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 318,
        "elapsedMs": 320,
        "cliKinds": {
          "batch": 6,
          "get.count": 18,
          "is.visible": 16,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-007",
        "cliCalls": 72,
        "browserCommands": 90,
        "snapshots": 8,
        "fullSnapshots": 4,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 540,
        "elapsedMs": 941,
        "cliKinds": {
          "batch": 10,
          "get.count": 33,
          "is.visible": 27,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-008",
        "cliCalls": 52,
        "browserCommands": 63,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 374,
        "elapsedMs": 377,
        "cliKinds": {
          "batch": 7,
          "get.count": 22,
          "is.visible": 21,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-009",
        "cliCalls": 98,
        "browserCommands": 115,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 686,
        "elapsedMs": 853,
        "cliKinds": {
          "batch": 10,
          "get.count": 42,
          "is.visible": 43,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-010",
        "cliCalls": 56,
        "browserCommands": 69,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 446,
        "elapsedMs": 449,
        "cliKinds": {
          "batch": 7,
          "get.count": 24,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-011",
        "cliCalls": 56,
        "browserCommands": 66,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 413,
        "elapsedMs": 421,
        "cliKinds": {
          "batch": 6,
          "get.count": 25,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-012",
        "cliCalls": 104,
        "browserCommands": 119,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 8,
        "readbacks": 0,
        "cliElapsedMs": 738,
        "elapsedMs": 898,
        "cliKinds": {
          "batch": 8,
          "get.count": 48,
          "is.visible": 45,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-020",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 298,
        "elapsedMs": 298,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-021",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 309,
        "elapsedMs": 310,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-022",
        "cliCalls": 73,
        "browserCommands": 90,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 1,
        "cliElapsedMs": 577,
        "elapsedMs": 1028,
        "cliKinds": {
          "batch": 10,
          "get.count": 32,
          "is.visible": 24,
          "get.attr": 2,
          "get.url": 1,
          "click": 2,
          "scrollintoview": 2
        }
      },
      {
        "kind": "field",
        "stage": "m2-023",
        "cliCalls": 47,
        "browserCommands": 62,
        "snapshots": 5,
        "fullSnapshots": 3,
        "localSnapshots": 2,
        "batches": 9,
        "readbacks": 1,
        "cliElapsedMs": 388,
        "elapsedMs": 591,
        "cliKinds": {
          "batch": 9,
          "get.count": 19,
          "is.visible": 17,
          "fill": 1,
          "scrollintoview": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-024",
        "cliCalls": 41,
        "browserCommands": 53,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 1,
        "cliElapsedMs": 289,
        "elapsedMs": 292,
        "cliKinds": {
          "batch": 7,
          "get.count": 16,
          "is.visible": 16,
          "get.url": 1,
          "uncheck": 1
        }
      },
      {
        "kind": "readback",
        "stage": "m2-025",
        "cliCalls": 45,
        "browserCommands": 64,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 10,
        "readbacks": 5,
        "cliElapsedMs": 317,
        "elapsedMs": 316,
        "cliKinds": {
          "batch": 10,
          "get.count": 16,
          "is.visible": 19
        }
      },
      {
        "kind": "final",
        "stage": "FINAL",
        "cliCalls": 45,
        "browserCommands": 64,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 10,
        "readbacks": 5,
        "cliElapsedMs": 318,
        "elapsedMs": 317,
        "cliKinds": {
          "batch": 10,
          "get.count": 16,
          "is.visible": 19
        }
      }
    ],
    "overlayTransitions": [
      {
        "stage": "m2-009",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "m2-012",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "programElapsedMs": 14629,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "ff1a73c2ade3525cf211796b636ca7a145e0855a8fcdfd9ea5a51b5e6c41153f",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "business",
      "id": "register-b",
      "revision": 1,
      "contentHash": "124e4a4307e0d76af3263124f0fb7b653b6b91f74593d792c8b7bbc1314dd385"
    },
    {
      "kind": "component",
      "id": "amount",
      "revision": 1,
      "contentHash": "998ab1fd9f7e18f13b174a1a5b8c818d1dbe792d7bc2d728f8d43347f3a040dc"
    },
    {
      "kind": "component",
      "id": "category",
      "revision": 1,
      "contentHash": "1f831e921747f2549307c28ff0596809d2551d92bc3d4b655e911b2863008f3f"
    },
    {
      "kind": "component",
      "id": "date",
      "revision": 1,
      "contentHash": "5c8e8821dcd2b4143510f63cdb6544f8ce0a449985f80dca4f31011c59eaa104"
    },
    {
      "kind": "component",
      "id": "enabled",
      "revision": 1,
      "contentHash": "aa5130651c311b98066f5f587e32e72546ff47a7f875fc09086a6ca8dd420744"
    },
    {
      "kind": "component",
      "id": "text",
      "revision": 1,
      "contentHash": "db7ecd06ffd7928d6e58a07118da8331dd666fa91018af9a0c5a02c84daac6cc"
    },
    {
      "kind": "navigation",
      "id": "branch-b",
      "revision": 1,
      "contentHash": "0046c98e49ad9424528d81d8c32c3ec08f4198e49118a8f604c924adde26da7f"
    },
    {
      "kind": "navigation",
      "id": "common",
      "revision": 1,
      "contentHash": "b629ea49d0c7f0665e60ee8e9c05fa5532a8521da94d66d136a85d6fda9431c8"
    },
    {
      "kind": "page",
      "id": "drawer",
      "revision": 1,
      "contentHash": "ecac54e5e983185afc7e178b986eb0f644df42a6567d78bbd33a085c5eb5f0fa"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "cc95f7f84de88080f5dd9e9dddf977ff08319e58bb5756ac6eec409a544bf72c"
    },
    {
      "kind": "page",
      "id": "hub",
      "revision": 1,
      "contentHash": "b6798b3f20f0453fd945c13cc0ea438d1a340b2b1e6085700f57392ab3567ce2"
    },
    {
      "kind": "page",
      "id": "list",
      "revision": 1,
      "contentHash": "7e20fda98e0f7b6fba68a14f06c6aa2031a4277bbc795bb35ec64c9a79b902d8"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    },
    {
      "kind": "page",
      "id": "modal",
      "revision": 1,
      "contentHash": "1ae112dfdf9e9176bb4c357b41a5736807953003e3f206f633cded4c19af23ea"
    },
    {
      "kind": "page",
      "id": "popup",
      "revision": 1,
      "contentHash": "d68a0e9090a83374e17dc6b2977b8f2c0e662ce9baa84ef34a2ff6f585d9c234"
    },
    {
      "kind": "page",
      "id": "records",
      "revision": 1,
      "contentHash": "d7d42f9c3d4a722e748241369b8cb3b46f05ba43a0d82f92fb0f85c283584cf1"
    },
    {
      "kind": "page",
      "id": "table",
      "revision": 1,
      "contentHash": "7d8f2102ad08c0a6f81f7ccab8ba17198a1aa5865c3c0a91fe7d1e6b63b05775"
    }
  ],
  "stageSources": {
    "m2-001": {
      "asset": {
        "kind": "navigation",
        "id": "common"
      },
      "step": "expand"
    },
    "m2-002": {
      "asset": {
        "kind": "navigation",
        "id": "common"
      },
      "step": "hub"
    },
    "m2-003": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "search"
    },
    "m2-004": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "search"
    },
    "m2-005": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "list"
    },
    "m2-006": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "tab"
    },
    "m2-007": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "table"
    },
    "m2-008": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "detail"
    },
    "m2-009": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "detail-close"
    },
    "m2-010": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "add"
    },
    "m2-011": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "note"
    },
    "m2-012": {
      "asset": {
        "kind": "navigation",
        "id": "branch-b"
      },
      "step": "note-close"
    },
    "m2-020": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "field",
      "field": "name"
    },
    "m2-021": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "field",
      "field": "amount"
    },
    "m2-022": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "field",
      "field": "category"
    },
    "m2-023": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "field",
      "field": "date"
    },
    "m2-024": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "field",
      "field": "enabled"
    },
    "m2-025": {
      "asset": {
        "kind": "business",
        "id": "register-b"
      },
      "stage": "final-readback"
    }
  },
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1184,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### R61 负例 not-ready
~~~json
{
  "failedStep": {
    "phase": "m2-007",
    "step": "wait",
    "code": "PAGE_FEATURE_MISMATCH"
  },
  "proof": {
    "listValue": "list original",
    "table": 1,
    "ready": 0,
    "foreignReady": 1,
    "drawer": 0
  },
  "writes": [],
  "metrics": {
    "cliCalls": 963,
    "browserCommands": 1241,
    "snapshots": 124,
    "batches": 154,
    "readbacks": 0,
    "cliElapsedMs": 12163,
    "identityChecks": 0,
    "fullSnapshots": 79,
    "localSnapshots": 45,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 154,
      "get.count": 452,
      "is.visible": 312,
      "is.enabled": 8,
      "get.attr": 10,
      "get.url": 12,
      "fill": 4,
      "click": 7,
      "get.value": 2,
      "close": 1
    },
    "phases": [
      {
        "kind": "authentication",
        "stage": "LOGIN",
        "cliCalls": 216,
        "browserCommands": 310,
        "snapshots": 34,
        "fullSnapshots": 12,
        "localSnapshots": 22,
        "batches": 60,
        "readbacks": 0,
        "cliElapsedMs": 5689,
        "elapsedMs": 5696,
        "cliKinds": {
          "open": 1,
          "batch": 60,
          "get.count": 47,
          "is.visible": 80,
          "is.enabled": 8,
          "get.attr": 10,
          "get.url": 5,
          "fill": 3,
          "click": 2
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-001",
        "cliCalls": 27,
        "browserCommands": 37,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 227,
        "elapsedMs": 230,
        "cliKinds": {
          "batch": 6,
          "get.count": 10,
          "is.visible": 9,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-002",
        "cliCalls": 30,
        "browserCommands": 41,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 266,
        "elapsedMs": 265,
        "cliKinds": {
          "batch": 6,
          "get.count": 12,
          "is.visible": 10,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-003",
        "cliCalls": 24,
        "browserCommands": 34,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 5,
        "readbacks": 0,
        "cliElapsedMs": 201,
        "elapsedMs": 204,
        "cliKinds": {
          "batch": 5,
          "get.count": 9,
          "is.visible": 8,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-004",
        "cliCalls": 38,
        "browserCommands": 55,
        "snapshots": 8,
        "fullSnapshots": 3,
        "localSnapshots": 5,
        "batches": 9,
        "readbacks": 0,
        "cliElapsedMs": 393,
        "elapsedMs": 597,
        "cliKinds": {
          "batch": 9,
          "get.count": 15,
          "is.visible": 12,
          "get.url": 1,
          "get.value": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-005",
        "cliCalls": 36,
        "browserCommands": 48,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 321,
        "elapsedMs": 320,
        "cliKinds": {
          "batch": 6,
          "get.count": 15,
          "is.visible": 13,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-006",
        "cliCalls": 42,
        "browserCommands": 54,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 366,
        "elapsedMs": 371,
        "cliKinds": {
          "batch": 6,
          "get.count": 18,
          "is.visible": 16,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-007",
        "cliCalls": 550,
        "browserCommands": 662,
        "snapshots": 56,
        "fullSnapshots": 54,
        "localSnapshots": 2,
        "batches": 56,
        "readbacks": 0,
        "cliElapsedMs": 4700,
        "elapsedMs": 15190,
        "cliKinds": {
          "batch": 56,
          "get.count": 326,
          "is.visible": 164,
          "get.url": 1,
          "click": 1,
          "get.value": 1,
          "close": 1
        }
      }
    ]
  },
  "modelCalls": 0,
  "cleanup": "CLOSED"
}
~~~

### R61 负例 container-lost
~~~json
{
  "failedStep": {
    "phase": "m2-020",
    "step": "pageAfter",
    "code": "PAGE_NOT_READY"
  },
  "proof": {
    "listValue": "list original",
    "table": 0,
    "ready": 0,
    "foreignReady": 1,
    "drawer": 1
  },
  "writes": [
    {
      "stage": "m2-020",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    }
  ],
  "metrics": {
    "cliCalls": 890,
    "browserCommands": 1149,
    "snapshots": 108,
    "batches": 151,
    "readbacks": 0,
    "cliElapsedMs": 10306,
    "identityChecks": 0,
    "fullSnapshots": 43,
    "localSnapshots": 65,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 151,
      "get.count": 338,
      "is.visible": 342,
      "is.enabled": 10,
      "get.attr": 10,
      "get.url": 18,
      "fill": 5,
      "click": 12,
      "get.value": 2,
      "close": 1
    },
    "phases": [
      {
        "kind": "authentication",
        "stage": "LOGIN",
        "cliCalls": 216,
        "browserCommands": 310,
        "snapshots": 34,
        "fullSnapshots": 12,
        "localSnapshots": 22,
        "batches": 60,
        "readbacks": 0,
        "cliElapsedMs": 4853,
        "elapsedMs": 4867,
        "cliKinds": {
          "open": 1,
          "batch": 60,
          "get.count": 47,
          "is.visible": 80,
          "is.enabled": 8,
          "get.attr": 10,
          "get.url": 5,
          "fill": 3,
          "click": 2
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-001",
        "cliCalls": 27,
        "browserCommands": 37,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 224,
        "elapsedMs": 224,
        "cliKinds": {
          "batch": 6,
          "get.count": 10,
          "is.visible": 9,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-002",
        "cliCalls": 30,
        "browserCommands": 41,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 246,
        "elapsedMs": 248,
        "cliKinds": {
          "batch": 6,
          "get.count": 12,
          "is.visible": 10,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-003",
        "cliCalls": 24,
        "browserCommands": 34,
        "snapshots": 5,
        "fullSnapshots": 2,
        "localSnapshots": 3,
        "batches": 5,
        "readbacks": 0,
        "cliElapsedMs": 196,
        "elapsedMs": 197,
        "cliKinds": {
          "batch": 5,
          "get.count": 9,
          "is.visible": 8,
          "get.url": 1,
          "fill": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-004",
        "cliCalls": 38,
        "browserCommands": 55,
        "snapshots": 8,
        "fullSnapshots": 3,
        "localSnapshots": 5,
        "batches": 9,
        "readbacks": 0,
        "cliElapsedMs": 350,
        "elapsedMs": 549,
        "cliKinds": {
          "batch": 9,
          "get.count": 15,
          "is.visible": 12,
          "get.url": 1,
          "get.value": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-005",
        "cliCalls": 36,
        "browserCommands": 48,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 289,
        "elapsedMs": 290,
        "cliKinds": {
          "batch": 6,
          "get.count": 15,
          "is.visible": 13,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-006",
        "cliCalls": 42,
        "browserCommands": 54,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 372,
        "elapsedMs": 374,
        "cliKinds": {
          "batch": 6,
          "get.count": 18,
          "is.visible": 16,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-007",
        "cliCalls": 72,
        "browserCommands": 90,
        "snapshots": 8,
        "fullSnapshots": 4,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 562,
        "elapsedMs": 967,
        "cliKinds": {
          "batch": 10,
          "get.count": 33,
          "is.visible": 27,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-008",
        "cliCalls": 52,
        "browserCommands": 63,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 366,
        "elapsedMs": 368,
        "cliKinds": {
          "batch": 7,
          "get.count": 22,
          "is.visible": 21,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-009",
        "cliCalls": 98,
        "browserCommands": 115,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 10,
        "readbacks": 0,
        "cliElapsedMs": 712,
        "elapsedMs": 876,
        "cliKinds": {
          "batch": 10,
          "get.count": 42,
          "is.visible": 43,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-010",
        "cliCalls": 56,
        "browserCommands": 69,
        "snapshots": 6,
        "fullSnapshots": 2,
        "localSnapshots": 4,
        "batches": 7,
        "readbacks": 0,
        "cliElapsedMs": 444,
        "elapsedMs": 448,
        "cliKinds": {
          "batch": 7,
          "get.count": 24,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-011",
        "cliCalls": 56,
        "browserCommands": 66,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 6,
        "readbacks": 0,
        "cliElapsedMs": 422,
        "elapsedMs": 428,
        "cliKinds": {
          "batch": 6,
          "get.count": 25,
          "is.visible": 23,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "navigation",
        "stage": "m2-012",
        "cliCalls": 104,
        "browserCommands": 119,
        "snapshots": 7,
        "fullSnapshots": 3,
        "localSnapshots": 4,
        "batches": 8,
        "readbacks": 0,
        "cliElapsedMs": 792,
        "elapsedMs": 955,
        "cliKinds": {
          "batch": 8,
          "get.count": 48,
          "is.visible": 45,
          "is.enabled": 1,
          "get.url": 1,
          "click": 1
        }
      },
      {
        "kind": "field",
        "stage": "m2-020",
        "cliCalls": 39,
        "browserCommands": 48,
        "snapshots": 4,
        "fullSnapshots": 2,
        "localSnapshots": 2,
        "batches": 5,
        "readbacks": 0,
        "cliElapsedMs": 478,
        "elapsedMs": 482,
        "cliKinds": {
          "batch": 5,
          "get.count": 18,
          "is.visible": 12,
          "get.url": 1,
          "fill": 1,
          "get.value": 1,
          "close": 1
        }
      }
    ],
    "overlayTransitions": [
      {
        "stage": "m2-009",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      },
      {
        "stage": "m2-012",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
          "VISIBLE_MOVING",
          "HIDDEN"
        ]
      }
    ]
  },
  "modelCalls": 0,
  "cleanup": "CLOSED"
}
~~~

### R62 第1轮
~~~json
{
  "proof": {
    "status": "PASS",
    "explorationOpenMs": 2763,
    "openBudgetMs": 15000,
    "ordinaryBudgetMs": 5000,
    "explorationCliCalls": 16,
    "loginCliCalls": 140,
    "logoutCliCalls": 26,
    "confirmationMismatchRejected": true,
    "addressMismatchRejected": true,
    "receiptConsumed": true,
    "finalBusinessStatus": "NOT_RUN",
    "modelCalls": 0
  },
  "negative": [
    {
      "status": "STOPPED",
      "expected": "LOGIN_EXPIRED",
      "actual": "LOGIN_EXPIRED",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    },
    {
      "status": "STOPPED",
      "expected": "AUTH_PAGE_NOT_READY",
      "actual": "AUTH_PAGE_NOT_READY",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    }
  ]
}
~~~

### R62 第2轮
~~~json
{
  "proof": {
    "status": "PASS",
    "explorationOpenMs": 2914,
    "openBudgetMs": 15000,
    "ordinaryBudgetMs": 5000,
    "explorationCliCalls": 16,
    "loginCliCalls": 140,
    "logoutCliCalls": 26,
    "confirmationMismatchRejected": true,
    "addressMismatchRejected": true,
    "receiptConsumed": true,
    "finalBusinessStatus": "NOT_RUN",
    "modelCalls": 0
  },
  "negative": [
    {
      "status": "STOPPED",
      "expected": "LOGIN_EXPIRED",
      "actual": "LOGIN_EXPIRED",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    },
    {
      "status": "STOPPED",
      "expected": "AUTH_PAGE_NOT_READY",
      "actual": "AUTH_PAGE_NOT_READY",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    }
  ]
}
~~~

### R62 第3轮
~~~json
{
  "proof": {
    "status": "PASS",
    "explorationOpenMs": 2657,
    "openBudgetMs": 15000,
    "ordinaryBudgetMs": 5000,
    "explorationCliCalls": 16,
    "loginCliCalls": 140,
    "logoutCliCalls": 26,
    "confirmationMismatchRejected": true,
    "addressMismatchRejected": true,
    "receiptConsumed": true,
    "finalBusinessStatus": "NOT_RUN",
    "modelCalls": 0
  },
  "negative": [
    {
      "status": "STOPPED",
      "expected": "LOGIN_EXPIRED",
      "actual": "LOGIN_EXPIRED",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    },
    {
      "status": "STOPPED",
      "expected": "AUTH_PAGE_NOT_READY",
      "actual": "AUTH_PAGE_NOT_READY",
      "logoutClicks": 0,
      "receiptConsumed": true,
      "modelCalls": 0
    }
  ]
}
~~~

### v033-http 0
~~~json
{
  "systemId": "ant-system",
  "businessId": "ant-drawer",
  "configDigest": "7c7e1f9710f8f322305dbf24ca28e3593c9c81218bcdadf3e44ec286d6b8050f",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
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
  "failedStep": null,
  "notExecuted": [],
  "writes": [
    {
      "stage": "stable",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "amount",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "remarks",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-org",
      "parameter": "org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-type",
      "parameter": "type",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-status",
      "parameter": "status",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-async-org",
      "parameter": "async-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-virtual-org",
      "parameter": "virtual-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-tags",
      "parameter": "tags",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-linked",
      "parameter": "linked",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-date",
      "parameter": "date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-editable-date",
      "parameter": "editable-date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-time",
      "parameter": "time",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime",
      "parameter": "datetime",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-range",
      "parameter": "range",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
      "result": "ACKNOWLEDGED"
    }
  ],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 1047,
    "browserCommands": 1371,
    "snapshots": 56,
    "batches": 222,
    "readbacks": 48,
    "cliElapsedMs": 12472,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 778
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 789
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 916
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1155
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3149
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2270
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 927
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1023
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 306
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1847
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1751
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1163
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3211
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 222,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 325,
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
  "programElapsedMs": 27640,
  "submissionAuthorized": false,
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1047,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### v033-http 1
~~~json
{
  "systemId": "ant-system",
  "businessId": "ant-drawer",
  "configDigest": "7c7e1f9710f8f322305dbf24ca28e3593c9c81218bcdadf3e44ec286d6b8050f",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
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
  "failedStep": null,
  "notExecuted": [],
  "writes": [
    {
      "stage": "stable",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "amount",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "remarks",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-org",
      "parameter": "org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-type",
      "parameter": "type",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-status",
      "parameter": "status",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-async-org",
      "parameter": "async-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-virtual-org",
      "parameter": "virtual-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-tags",
      "parameter": "tags",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-linked",
      "parameter": "linked",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-date",
      "parameter": "date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-editable-date",
      "parameter": "editable-date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-time",
      "parameter": "time",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime",
      "parameter": "datetime",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-range",
      "parameter": "range",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
      "result": "ACKNOWLEDGED"
    }
  ],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 1094,
    "browserCommands": 1418,
    "snapshots": 56,
    "batches": 225,
    "readbacks": 48,
    "cliElapsedMs": 12905,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 768
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 766
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 926
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1143
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3976
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2255
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 935
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1223
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 311
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1805
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2115
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1145
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3204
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
  "programElapsedMs": 29037,
  "submissionAuthorized": false,
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1094,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### v033-tls 0
~~~json
{
  "systemId": "ant-system",
  "businessId": "ant-drawer",
  "configDigest": "7c7e1f9710f8f322305dbf24ca28e3593c9c81218bcdadf3e44ec286d6b8050f",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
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
  "failedStep": null,
  "notExecuted": [],
  "writes": [
    {
      "stage": "stable",
      "parameter": "name",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "amount",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "stable",
      "parameter": "remarks",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-org",
      "parameter": "org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-type",
      "parameter": "type",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-status",
      "parameter": "status",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-async-org",
      "parameter": "async-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-virtual-org",
      "parameter": "virtual-org",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-tags",
      "parameter": "tags",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "choose-linked",
      "parameter": "linked",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-date",
      "parameter": "date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-editable-date",
      "parameter": "editable-date",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-time",
      "parameter": "time",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime",
      "parameter": "datetime",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-range",
      "parameter": "range",
      "result": "ACKNOWLEDGED"
    },
    {
      "stage": "pick-datetime-range",
      "parameter": "datetime-range",
      "result": "ACKNOWLEDGED"
    }
  ],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 1048,
    "browserCommands": 1372,
    "snapshots": 56,
    "batches": 222,
    "readbacks": 48,
    "cliElapsedMs": 12042,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 777
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 783
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 933
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1144
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3161
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2249
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 923
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1034
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 308
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1826
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1753
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1159
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3200
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 222,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 325,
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
  "programElapsedMs": 27209,
  "submissionAuthorized": false,
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1048,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### v033-strict 0
~~~json
{
  "systemId": "ant-system",
  "businessId": "ant-drawer",
  "configDigest": "7c7e1f9710f8f322305dbf24ca28e3593c9c81218bcdadf3e44ec286d6b8050f",
  "status": "STOPPED",
  "phase": "LOGIN",
  "login": "FAILED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": {
    "phase": "LOGIN",
    "step": "open",
    "code": "HTTPS_CERTIFICATE_ERROR"
  },
  "notExecuted": [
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
  "writes": [],
  "cleanup": "CLOSED",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 2,
    "browserCommands": 2,
    "snapshots": 0,
    "batches": 0,
    "readbacks": 0,
    "cliElapsedMs": 2815,
    "identityChecks": 0,
    "fullSnapshots": 0,
    "localSnapshots": 0,
    "components": [],
    "cliKinds": {
      "open": 1,
      "close": 1
    }
  },
  "programElapsedMs": 2818,
  "submissionAuthorized": false,
  "httpsCertificateMode": "VERIFY",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "STOPPED",
  "deterministicCliCalls": 2,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~
