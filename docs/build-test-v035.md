# Business Automation V0.3.5 R48—R50 真实内网运行兼容整改报告

研发基线 e2fb1eb3ac06f37832484d4f07afea5e5cb6d0b5，Tree 545b82e9f82c434106e8afd61f89d3307785bc65。本地基线 f74b66ba9a3356c365fbe8ec477cfafce01df937 代码树一致。分支 feature/m02-deterministic-runner、PR #1，不合并 main。版本0.3.5。仅定向整改，不改 Code-Harness、旧执行架构或其他组件。

## R48 自签名 HTTPS（P0）

根因：V0.3.4 原生 transport 首次 open 仅携带 --headed，未传 --ignore-https-errors。内网真实失败后 Agent 接管成功的12/12证据来自用户描述，不计为本次确定性研发测试。

修复：环境为 test 的原请求 normalizeInput 支持可选布尔 ignoreHttpsErrors，HTTPS 缺省 true、明确 false 保持严格证书验证、HTTP 不加参数。nativeTransport 仅首次 open 携带 --ignore-https-errors，后续原有 --session 不变；仍使用原生 CLI 独立配置、既有域名限制及原环境隔离。不修改系统 CA 或 Chrome 全局配置；原生明确证书失败归类 HTTPS_CERTIFICATE_ERROR，不泄露原始 stderr；其他错误诊断保持原有逻辑。业务资产 digest/旧配置不变。探索、登录、执行 Skill 同一证书策略。

真实测试：OpenSSL 临时生成自签名 localhost 证书，subject=issuer=CN=localhost，SAN DNS:localhost/IP:127.0.0.1，测试服务器确实使用 HTTPS。未提交证书、私钥或修改全局信任。在 Mac Node26.0.0、agent-browser0.45.0、OpenCode2.3.0、真实 Ant Design5.27.6、React18.3.1、Chrome 上以原生 CLI 测试。严格验证失败在登录前，CLI2次含关闭，未填凭证。缺省兼容两组完整业务 FORM_READY；HTTP 同两组也通过。可信 HTTPS 只读探针用严格验证，真实 open 返回 Example Domain 标题，snapshot 读取实际页面内容，后续 lifecycle.reused=true、launchHash 一致。首次公开网页探针的 h1 断言失败，查明页面已不存在 h1，改为实际标题与快照证据后通过；未隐藏初始失败。仅一次性开发验证，不作为持续公网监测。

## R49 Select Enter 与 Drawer

沿用 V0.3.4 目标作用域、关联面板和活动选项确认、focus+Enter、实际选中及最终回读。真实 Ant AsyncSelect 使用测试专用模式：接收 Enter 后关闭 Drawer。程序在 choose-async-org / async-org.keyboard 返回 READBACK_MISMATCH，停止并清理；关闭前独立原生读取证实 Drawer 不可见，列表机构原值不变，异常阶段未完成。未自动重开或回退全页定位。用户真实页面的偶发行为仍须现场验证，故障注入仅验证防误操作机制，不宣称已找出内网关闭根因。核心 Select/Drawer 实现不改，Skill 提供局部验证可视 option click 与资产适配说明。

## R50 报告区分

原始 runBusiness JSON 增加 executionMode、deterministicStatus、finalBusinessStatus、deterministicCliCalls、agentCliCalls、agentStatus、totalModelCalls、totalElapsedMs、httpsCertificateMode；原 status、failedStep、metrics、cleanup 和内部模型次数保留。run 前置失败也增加模式字段。business-report.mjs 为纯报告汇总脚本（不启动浏览器、模型或平台），分别嵌入原始两个阶段报告，不覆盖原始确定性失败。DETERMINISTIC/AGENT/HYBRID、失败保留、UNKNOWN、无效状态等五项专项通过。实际模型接管须用户授权且执行器已结束，Skill 不允许把 HYBRID 的最终业务 FORM_READY 冒充确定性成功。实际 Agent 回读依据由 Agent 阶段提供，纯汇总并不自行验证真实页面，不宣称本轮实测了私有模型接管。

## 真实浏览器与默认回归

| 测试 | 结果 |
|---|---|
| 默认全量（最终代码，串行） | 332项，263通过，0失败，69跳过（含16项原生专项） |
| 真实 HTTPS 自签名：兼容 | 2/2 FORM_READY |
| 真实 HTTPS 自签名：严格 | 1/1 正确 STOPPED / HTTPS_CERTIFICATE_ERROR |
| 真实可信 HTTPS：严格 | 1/1 只读打开、标题、快照、会话复用 |
| 真实 HTTP Ant完整业务 | 2/2 FORM_READY |
| 历史 V032 原生 | 6/6 |
| V034 原生异常（含新增 Enter 关闭 Drawer） | 7/7 |
| 默认项目去重覆盖 | 332项，279通过，0失败，53历史平台跳过 |
| 另计自签名 HTTPS 3个补充场景 | 335个场景，282通过，0失败，53历史平台跳过 |
| OpenCode debug agents | exit0，发现 business-browser |

默认和原生专项分别串行。HTTPS成功及严格反例在相同最终运行时代码上验证；随后仅增加测试 fixture 的 Enter 故障注入条件及独立报告/测试/文档，正常页面路径不变，HTTP全量及最终默认回归通过。原 V034 重复10轮开关专项本轮未再单独跑；正常 HTTP/HTTPS 链路含初次 Drawer/Modal 开关及历史异常回归。所有本轮最终专项通过。真实 Windows Node24、内网 agent-browser 版本、内网具体证书及真实12字段资产尚未现场验证，不等于内网确定性验收。无新增运行依赖，无浏览器旁路，未修改 src/dist/examples/opencode.json/历史探索及登录辅助脚本。

| 协议 | 组 | 业务状态 | 字段/列表 | 程序ms | CLI | 完整Snapshot | 内部模型 |
|---|---|---|---|---:|---:|---:|---:|
| 自签名HTTPS | 0 | FORM_READY | 16/16；5/5 | 27842 | 1044 | 51 | 0 |
| 自签名HTTPS | 1 | FORM_READY | 16/16；5/5 | 29129 | 1096 | 51 | 0 |
| HTTP | 0 | FORM_READY | 16/16；5/5 | 29475 | 1044 | 51 | 0 |
| HTTP | 1 | FORM_READY | 16/16；5/5 | 29285 | 1089 | 51 | 0 |

## 脱敏实际结构化证据

### 自签名HTTPS 数据组0
~~~json
{
  "status": "FORM_READY",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
  "deterministicCliCalls": 1044,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "modelCallsFromProgram": 0,
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN",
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
    "cliElapsedMs": 12942,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 750
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 753
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 920
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1118
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3110
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2256
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 924
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1017
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 291
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1766
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1704
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1106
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
  "programElapsedMs": 27842,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 自签名HTTPS 数据组1
~~~json
{
  "status": "FORM_READY",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
  "deterministicCliCalls": 1096,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "modelCallsFromProgram": 0,
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN",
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
    "browserCommands": 1417,
    "snapshots": 55,
    "batches": 223,
    "readbacks": 48,
    "cliElapsedMs": 13187,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 758
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 736
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 902
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1129
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3939
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2253
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 924
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1199
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 294
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1809
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2107
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1114
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3140
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 223,
      "get.url": 46,
      "is.enabled": 5,
      "click": 52,
      "get.count": 346,
      "is.visible": 328,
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
  "programElapsedMs": 29129,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### HTTP 数据组0
~~~json
{
  "status": "FORM_READY",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "NOT_APPLICABLE",
  "deterministicCliCalls": 1044,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "modelCallsFromProgram": 0,
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN",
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
    "cliElapsedMs": 14567,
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
        "elapsedMs": 729
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 919
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1113
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3100
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2236
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 924
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1014
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 293
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1795
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1714
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1101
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
  "programElapsedMs": 29475,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### HTTP 数据组1
~~~json
{
  "status": "FORM_READY",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "httpsCertificateMode": "NOT_APPLICABLE",
  "deterministicCliCalls": 1089,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "modelCallsFromProgram": 0,
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN",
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
    "cliElapsedMs": 13427,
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
        "elapsedMs": 727
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 909
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1103
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3929
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2254
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 921
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1187
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 289
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1823
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2082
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
  "programElapsedMs": 29285,
  "submissionAuthorized": false,
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION"
}
~~~

### 严格验证拒绝自签名证书
~~~json
{
  "status": "STOPPED",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "STOPPED",
  "httpsCertificateMode": "VERIFY",
  "failedStep": {
    "phase": "LOGIN",
    "step": "open",
    "code": "HTTPS_CERTIFICATE_ERROR"
  },
  "metrics": {
    "cliCalls": 2,
    "browserCommands": 2,
    "snapshots": 0,
    "batches": 0,
    "readbacks": 0,
    "cliElapsedMs": 6755,
    "identityChecks": 0,
    "fullSnapshots": 0,
    "localSnapshots": 0,
    "components": [],
    "cliKinds": {
      "open": 1,
      "close": 1
    }
  },
  "modelCallsFromProgram": 0,
  "programElapsedMs": 6757,
  "cleanup": "CLOSED"
}
~~~

### 原生异常结果
~~~json
[
  {
    "mode": "enter-close-drawer",
    "status": "STOPPED",
    "failedStep": {
      "phase": "choose-async-org",
      "step": "async-org.keyboard",
      "code": "READBACK_MISMATCH"
    },
    "evidence": {
      "type": 0,
      "status": 0,
      "virtual": 0,
      "pickerCount": 0,
      "drawerVisible": false,
      "listOrg": "列表机构"
    },
    "modelCalls": 0
  },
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
      "pickerCount": 0,
      "drawerVisible": true,
      "listOrg": "列表机构"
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
      "pickerCount": 1,
      "drawerVisible": true,
      "listOrg": "列表机构"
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
      "pickerCount": 2,
      "drawerVisible": true,
      "listOrg": "列表机构"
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
      "pickerCount": 1,
      "drawerVisible": true,
      "listOrg": "列表机构"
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
      "pickerCount": 1,
      "drawerVisible": true,
      "listOrg": "列表机构"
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
      "pickerCount": 0,
      "drawerVisible": true,
      "listOrg": "列表机构"
    },
    "modelCalls": 0
  }
]
~~~

## 交付与复验

使用 docs/opencode-v035.md，旧资产不必整体重建。Windows 现场先核对实际 agent-browser --help 支持 --ignore-https-errors，再按原 inspect/confirmDigest/run 流程执行，预期 executionMode=DETERMINISTIC、deterministicStatus=FORM_READY、finalBusinessStatus=FORM_READY；如失败保留原始报告，不自动接管。研发验证可提交独立审核；最终内网定向复验仍是必要项。
