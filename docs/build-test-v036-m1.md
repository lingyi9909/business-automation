# V0.3.6-dev.m1 实际研发测试报告

设计审核基线 a6a2fa1974ab0b7def26bb2cc74661d596f6fab3，Tree c87702c04aec966fbfbcd3503aa2a33798e67889；本地设计基线 ed39786562053f0f986a176384db341ae6235c4f 代码树一致。仅 M1（T01/T02/T08基础/T11）及实际 Type-Enter 探针。不合并 main。原 scripts/business-runtime.mjs、business-runtime-native.mjs、business-runtime-assets.mjs、business-locator.mjs、src/dist 及审核设计契约无改动。Node 26.0.0 / Mac / agent-browser0.45.0 / OpenCode2.3.0 / Ant Design5.27.6、React18.3.1；真实 Chrome。无新增运行依赖。

## M1 代码与能力

| 模块 | 实现 | 验证 |
|---|---|---|
| T01 | business-knowledge-schema.mjs，使用实际审核 JSON Schema 的有限 Draft2020-12 子集、关键字审计、结构与语义基础分离；不接受新未知关键字，未宣称通用 Schema 引擎 | 22例、workspace/catalog、三种合法变体、32设计结构/准入反例及额外安全探针 |
| T02 | business-workspace.mjs：独立路径/初始化、不可变候选、catalog基础读/初始化、字节哈希、同目录原子不覆盖发布、维护锁、备份/恢复 | 中文空格目录、锁、原字节、重复/冲突、损坏、恢复与删除旧安装模拟 |
| T08基础 | business-knowledge.mjs：闭包、精确内容引用、循环/缺失/冲突/跨系统、局部作用域及槽位/字段/阶段/观察语义，experience 的精确引用与报告 hash | 两业务共享12个闭包中的公共修订、所有6类结构及基本语义、9跨对象反例、引用负例、无关变化摘要稳定 |
| T11 | 原v1 loader/compiler保留；business-project/run路由到外部legacy，scaffold模板仍从安装目录，完整迁移原目录/额外MD/报告/空目录、单独notes | SHA256、重复、冲突、原10文件摘要及编译对象深等价；真实迁移后原生业务执行 |
| 原生探针 | 独立 Ant fixture + 原生 CLI test，未开放 runtime type 白名单 | 真实 fill/type、--clear、batch、focus/Enter、无 Option 实际提交、独立 selected/联动、无匹配与Drawer关闭 |

知识结构通过只返回 KNOWLEDGE_STRUCTURE_VALID / NOT_ASSESSED / executionAuthorized=false / cliCalls=0。contentDigest 是 M1 结构闭包摘要，不是尚未实现的 planDigest/admissionDigest。候选清单/稳定证明结构可校验，不实现实际准入/稳定生效/候选执行；CLI拒绝 v2 运行及 promote/rollback。未引入新的执行引擎。旧运行阶段、模型调用、HTTPS、R50 模式报告均保持。

## 自动化测试及原生回归

| 项目 | 实际结果 |
|---|---|
| M1 新增知识测试 | 46/46 |
| 最终默认全量（串行） | 379项，309通过，0失败，70跳过（含17原生专项） |
| 迁移后历史 Ant HTTP 两组 | 2/2 FORM_READY |
| 自签名 HTTPS 迁移后成功与严格证书拒绝 | 2/2（1 FORM_READY，1正确 STOPPED） |
| 历史 V032 真实原生 | 6/6 |
| 历史 V034 真实异常（含 R49） | 7/7 |
| 可信 HTTPS 严格验证 | 1/1 |
| 新增真实 Type-Enter 探针最终版 | 1/1 |
| 最终冻结版迁移后 HTTP 数据组0额外重复 | 1/1 FORM_READY |
| 默认项目去重合计 | 379项，326通过，0失败，53历史平台跳过 |
| 含额外2种HTTPS场景 | 381个场景，328通过，0失败，53跳过 |
| 再含最终HTTP重复执行 | 382次场景执行，329通过，0失败，53跳过 |

所有上述最终专项实际退出码0。早期 CLI 打包测试发现新 schema 未复制至隔离安装目录、补齐 docs 后通过；新 M1 CLI测试遗漏 dist 亦已修复。早期 Ant Type探针假设普通 keydown 增加未成立，改为观测实际 onSearch 与 keydown，后两次真实测试均通过；不隐藏此发现。历史浏览器专项运行期间只继续完善 M1 基础模块，原核心执行器及fixture原正常路径未变；最终冻结版再次真实验证迁移后的HTTP、可信HTTPS及Type探针、全量默认。历史 V034 各10轮弹窗压力本轮未单独重跑。

| 场景 | 数据组 | 状态 | 最终业务/列表字段 | 程序 ms | CLI | 内部模型 |
|---|---|---|---|---:|---:|---:|
| 迁移HTTP | 0 | FORM_READY | 16/16、5/5 | 28431 | 1040 | 0 |
| 迁移HTTP | 1 | FORM_READY | 16/16、5/5 | 28737 | 1095 | 0 |
| 迁移自签HTTPS | 0 | FORM_READY | 16/16、5/5 | 27254 | 1045 | 0 |
| 冻结版重复迁移HTTP | 0 | FORM_READY | 16/16、5/5 | 25914 | 1056 | 0 |

所有上述迁移测试记录10个旧固定资产文件摘要不变，编译对象深等价；额外 Markdown/脱敏报告/空目录及外部 notes 在独立迁移/备份测试验证。自签名严格模式 STOPPED 于 open，HTTPS_CERTIFICATE_ERROR，CLI2次（含清理），未进入登录。可信 HTTPS 返回真实页面标题及快照，会话复用。

## 运行命令与限制

默认 node --test --test-concurrency=1 tests/*.test.mjs；M1专项 node --test tests/business-knowledge-m1.test.mjs。真实测试串行，BA_M1_NATIVE_CLI 启用 tests/business-m1-type-probe.test.mjs；BA_V033_NATIVE_CLI、BA_V034_SCOPED=1、BA_M1_MIGRATED=1 启用 tests/business-runtime-v033-native.test.mjs；TLS临时证书使用 BA_ANT_TLS_CERT/BA_ANT_TLS_KEY，BA_V035_STRICT=1 与 --test-name-pattern=business 0 验证拒绝；BA_V032_NATIVE_CLI、BA_V034_NATIVE_CLI 启用对应历史专项；BA_V035_TRUSTED_CLI、BA_V035_TRUSTED_URL=https://example.com/ 启用可信HTTPS只读探针。环境变量清除后默认回归。详见 opencode-v036-m1.md。

Windows Node24、NTFS 硬链接及中文空格真实运行、内网实际CLI版本与实际业务仍未测试。Mac路径/升级/恢复模拟不代替 Windows 实机。M2公共认证/导航/组件执行与编译 lowering、M3运行时Type-Enter/动态行/观察/联动、M4探索与真实候选准入/经验回写/激活、M5双业务V2实际执行均未实施。Schema已审核契约不改；有限验证器只覆盖其现行关键字，不是任意JSON Schema通用实现。M1未建立实际证据真实性判定，不将合成哈希或结构通过冒充执行验收。原有v1可继续使用。

## 实际原生报告（虚构数据，删除会话/任务标识）

### migrated-http 0
~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "NOT_APPLICABLE",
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
    "cliCalls": 1040,
    "browserCommands": 1361,
    "snapshots": 55,
    "batches": 220,
    "readbacks": 48,
    "cliElapsedMs": 13593,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 763
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 734
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 931
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1110
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3143
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2201
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 924
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1041
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 298
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1775
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1700
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1134
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3128
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 220,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 322,
      "is.visible": 310,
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
  "programElapsedMs": 28431,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### migrated-http 1
~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "NOT_APPLICABLE",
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
    "cliCalls": 1095,
    "browserCommands": 1419,
    "snapshots": 56,
    "batches": 225,
    "readbacks": 48,
    "cliElapsedMs": 12696,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 733
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 692
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 868
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1081
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3936
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2232
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 907
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1158
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 287
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1785
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2068
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1136
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3125
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 225,
      "get.url": 46,
      "is.enabled": 5,
      "click": 52,
      "get.count": 344,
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
  "programElapsedMs": 28737,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### migrated-https 0
~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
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
    "cliCalls": 1045,
    "browserCommands": 1366,
    "snapshots": 55,
    "batches": 220,
    "readbacks": 48,
    "cliElapsedMs": 12353,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 747
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 719
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 913
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1120
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3126
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2252
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 882
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 960
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 297
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1791
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1675
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1093
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3132
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 220,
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
  "programElapsedMs": 27254,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### final-migrated 0
~~~json
{
  "status": "FORM_READY",
  "failedStep": null,
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "NOT_APPLICABLE",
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
    "cliCalls": 1056,
    "browserCommands": 1382,
    "snapshots": 57,
    "batches": 223,
    "readbacks": 48,
    "cliElapsedMs": 10558,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 5,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 968
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 683
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 885
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1067
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3088
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2209
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 888
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 965
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 281
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1812
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1637
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1097
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3009
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 223,
      "get.url": 46,
      "is.enabled": 5,
      "click": 49,
      "get.count": 329,
      "is.visible": 315,
      "get.attr": 23,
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
  "programElapsedMs": 25914,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### strict 0
~~~json
{
  "status": "STOPPED",
  "failedStep": {
    "phase": "LOGIN",
    "step": "open",
    "code": "HTTPS_CERTIFICATE_ERROR"
  },
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "STOPPED",
  "httpsCertificateMode": "VERIFY",
  "completedStages": [],
  "fields": [],
  "metrics": {
    "cliCalls": 2,
    "browserCommands": 2,
    "snapshots": 0,
    "batches": 0,
    "readbacks": 0,
    "cliElapsedMs": 4227,
    "identityChecks": 0,
    "fullSnapshots": 0,
    "localSnapshots": 0,
    "components": [],
    "cliKinds": {
      "open": 1,
      "close": 1
    }
  },
  "programElapsedMs": 4230,
  "modelCallsFromProgram": 0,
  "submissionAuthorized": false,
  "cleanup": "CLOSED"
}
~~~
