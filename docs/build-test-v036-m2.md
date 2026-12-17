# V0.3.6-dev.m2 研发及实际验收报告

研发基线 bc06b4afdb72deb95b286635b90434508d59790c / Tree ce75e6acff6e9dd2a2081ba984da8f3d604b11c9；本地等价基线 aa3cd958c8e109075fec42f1736369f6ce9d2f89。仅 M2，原已审核设计、Schema、Workspace 实现、src/dist 不改；无新增运行依赖，不修改 Code-Harness，不合并 main。环境 Mac Node26.0.0 / agent-browser0.45.0 / Ant Design5.27.6 / React18.3.1 / 真实 Chrome。所有业务数据均为虚构。

## 1. 实现与验收边界

| 项 | 研发交付 | 证据 |
|---|---|---|
| T03 | 三认证模式、统一 resolver、实际类型/可见/可操作/readonly 检查、跨页面认证 marker；独立认证证据及确认、同会话退出 | 三模式真实登录及退出，三原生负例；交换角色/错误 fallback/缺凭证 precheck；独立证据链、版本不匹配/错误摘要/地址/receipt 拒绝 |
| T04 | 公共 route 展开为原 stage IR，菜单展开、搜索输入+Enter、异步结果、Tab/目标页 | 双业务共用 common，最终 fixture 只有 Enter 才触发异步结果，18阶段 |
| T05 | root/descendant/portal、List/Tab/Table/Drawer/Modal/Popup、父容器 scope 检查，旧 overlay/readyScope/locator 机制 | 双业务共用实际页面；真实 Modal/Popup 开关、Table/Tab、Drawer；列表同名原值不变 |
| T06 | 公共 recipe+slotDefaults+字段 slots 合并，不修改源资产；复用原组件/读回；M3 不支持策略明确失败 | 两业务5字段，5条 recipe；匿名 combobox、CSS、ID、label、placeholder、role 等；12项编译/边界自动测试 |
| T08 | M1 精确闭包→内存 lowering→原 compileStages→原 runBusiness；来源、stageSources、确定性 planDigest | 关联修订改摘要，无关修改不改；不生成伪V1或验证证据；正式V2业务入口拒绝 |
| Skill | login/exploration/execution/logout 和 AGENTS 使用实际 root，区分兼容 V1、V2 候选和已编译 | CLI/回归验证，M4 完整探索及回写仍待开发 |

保留原 V1 digest、编译和实际运行。V2 业务只在隔离 fixture 调用编译器和原执行器，不提供正式试运行开关。独立认证为限定的证据/摘要准入，不代表业务准入，AUTHENTICATED/LOGGED_OUT 与 FORM_READY 区分。

## 2. 实际测试统计

| 测试 | 实际通过 |
|---|---:|
| 最终默认全量（串行） | 400项：321通过、0失败、79跳过 |
| M2 新增编译/语义/入口 | 12/12（包含在默认全量） |
| M1 原46项 | 46/46（包含在默认全量） |
| M2 真实认证三模式+双业务+认证负例 | 8/8 |
| M2 独立认证真实探索证据链 | 1/1 |
| M2 加强菜单展开+真实 Enter 异步搜索后的两组重复 | 2/2 |
| M2 自签 HTTPS 认证及退出 | 1/1（额外环境） |
| 历史迁移后 HTTP 双业务 | 2/2 |
| 历史迁移后自签 HTTPS 成功及严格证书拒绝 | 2/2（额外环境） |
| 历史 V032 真实原生 | 6/6 |
| 历史 V034 真实异常 | 7/7 |
| M1 Type 探针 | 1/1 |
| 可信 HTTPS 严格验证 | 1/1 |
| 默认用例去重 | 400项：347通过、0失败、53历史平台跳过 |
| 含额外3个HTTPS场景 | 403场景：350通过、0失败、53跳过 |
| 含额外2次最终导航复测 | 405次场景执行：352通过、0失败、53跳过 |

所有上述最终专项均实际退出码0。统计不包含早期失败调试轮次，详见下文。历史运行时在最终专项前已冻结；后续仅补独立认证证据、测试夹具菜单展开/Enter 异步时序及指南，最终两业务和默认全量重跑。

## 3. 双业务公共知识复用与实际执行

两组业务每条实际闭包18个精确引用，其中16个完全相同（相同 kind/id/revision/contentHash）。业务自身与 branch route 不同。公共导航和页面及 recipe 并非仅同名，而是引用同一修订字节。不同字段定位覆盖不修改源 recipe。

| 业务 | 实际状态 | 阶段 | 最终字段 | 列表原值 | CLI | 程序 ms | 内部模型 |
|---|---|---:|---:|---|---:|---:|---:|
| register-a | FORM_READY | 18 | 5/5 | 未改变 | 1008 | 11694 | 0 |
| register-b | FORM_READY | 18 | 5/5 | 未改变 | 1006 | 11894 | 0 |

共同引用（来自两组最终原始报告）：
~~~json
[
  {
    "kind": "auth",
    "id": "request-captcha",
    "revision": 1,
    "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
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
    "contentHash": "5249936b5d5b6f1377e1122ce7a01a1b7605d7257a748559eee78a95be45f364"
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
    "contentHash": "63276b542cd8819a3bb7de7310328dab12d6e8c14fa2b1fb698f851e8e613eae"
  },
  {
    "kind": "page",
    "id": "table",
    "revision": 1,
    "contentHash": "518150c27e94eca73764849d2934febb3b1daa819b6172b9e728648cde172071"
  }
]
~~~

最终业务 A/B 的 planDigest 分别为：d2da28a756dd32439f525777423dedcaacac6db631339431063d97c08a16c9e5 与 47fd16f33362efe25a26c089923fc3f66dfa1a40b2f377001b50e5ddb7cb0d88。实际字段包括文本、金额、Ant Select、Ant DatePicker 与 Ant Form 内可见的原生 Checkbox（不是 Ant Checkbox）。完整回读和来源如下。

## 4. 认证真实证据

| 模式 | 登录结果 | CLI | 登录 ms | 退出 | CLI |
|---|---|---:|---:|---|---:|
| password-only | AUTHENTICATED | 124 | 5090 | LOGGED_OUT | 22 |
| fixed-captcha | AUTHENTICATED | 160 | 4246 | LOGGED_OUT | 22 |
| request-captcha | AUTHENTICATED | 192 | 4840 | LOGGED_OUT | 22 |

| 负例 | 真实停止原因 |
|---|---|
| wrong-user-control | AUTH_CONTROL_TYPE_MISMATCH |
| captcha-fail | CAPTCHA_READY_TIMEOUT |
| login-fail | LOGIN_FAILED |

静态 Role 互换及 fallback 不适配在浏览器启动前拒绝；CSS/ID 实际指向 button 而不是 input 在写凭证前 STOPPED。验证码未就绪及认证失败单独分类；成功 marker 超时有专用诊断（本轮未单独真实构造成功标记缺失）。独立认证证据专项先使用原生 CLI 在隔离虚构应用真实探索登录/退出并保存精确报告，再通过正式 auth helper 进行确认、认证、同会话退出及 receipt 消费。没有将 synthetic proof 当真实内网依据。当前代码会拒绝 CLI 版本不一致。
~~~json
{
  "status": "PASS",
  "explorationCliCalls": 16,
  "loginCliCalls": 124,
  "logoutCliCalls": 22,
  "confirmationMismatchRejected": true,
  "addressMismatchRejected": true,
  "receiptConsumed": true,
  "finalBusinessStatus": "NOT_RUN",
  "modelCalls": 0
}
~~~

## 5. 历史真实回归

| 场景 | 结果 | 字段 | 列表 | 程序 ms | CLI |
|---|---|---|---|---:|---:|
| v033-http 0 | FORM_READY | 16/16 | 5/5不变 | 27131 | 1048 |
| v033-http 1 | FORM_READY | 16/16 | 5/5不变 | 29039 | 1094 |
| v033-tls 0 | FORM_READY | 16/16 | 5/5不变 | 27370 | 1044 |
| v033-strict 0 | STOPPED | 未进入登录 | 未写入 | 2976 | 2 |

历史原10文件摘要不变、IR深等价、原执行器内部模型0、没有保存提交审批。严格自签 HTTPS 在 LOGIN/open 返回 HTTPS_CERTIFICATE_ERROR。V032 6/6、V034 7/7、可信 HTTPS 1/1、M1 Type 1/1；历史 V034 十轮弹窗压力本轮未单独重跑。

## 6. 调试发现及未验证能力

早期真实两业务在 Ant Checkbox 内部 input 定位停止。通过真实 CLI count=1 且 is visible=false 定位原因：Ant 的 input 隐藏实现。没有放松 visible 或绕过原生 CLI；改用原已支持的可见 native checkbox（Ant Form 内）。Ant Checkbox 此特定隐藏实现仍是明确缺口；不是 Ant Checkbox 真实通过。后续菜单搜索增强为 Enter 才触发异步结果，最终两业务已再次实测。M2 复用旧的 fill/select/check/uncheck/choose/picker/dynamic-select 兼容子集；实际双业务覆盖上述5字段，其他旧组件行为由历史 V1 原生回归保障，不等于所有 V2 组合逐个实测。

M3 Type-Enter/verified-exact-input、虚拟遮挡降级、复合回读、observe、动态行、复杂联动及未知 owner/close 策略未实施；明确拒绝，不静默降级。M4 普通V2候选准入/稳定生效/promotion/经验回写及M5完整验收未实施。独立认证的本地记录校验只核对证据、内容、CLI版本和确认，不自动判断实际观察真实性；仍需内网操作员实际验证。Windows Node24/NTFS、内网实际 CLI 和业务未测试。未执行新 Ant Checkbox 隐藏控件支持，不扩大范围。

## 7. 测试复现

默认 node --test --test-concurrency=1 tests/*.test.mjs。M2 新增单元 tests/business-knowledge-m2.test.mjs。安装 fixture 开发依赖后 BA_M2_NATIVE_CLI 指定实际 agent-browser 路径，串行运行 tests/business-knowledge-m2-native.test.mjs 与 tests/business-knowledge-m2-auth-evidence-native.test.mjs；额外 BA_ANT_TLS_CERT/KEY 与 --test-name-pattern=actual auth password-only。历史各环境变量沿用 docs/build-test-v036-m1.md；测试真实浏览器保持串行。内网运行不依赖 fixture/esbuild/Ant 开发依赖。

## 8. 真实原生报告（脱敏会话及任务标识）

### nav-native / M2_BUSINESS / a
~~~json
{
  "systemId": "m2-demo",
  "businessId": "register-a",
  "configDigest": "d2da28a756dd32439f525777423dedcaacac6db631339431063d97c08a16c9e5",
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
    "cliCalls": 1008,
    "browserCommands": 1360,
    "snapshots": 133,
    "batches": 204,
    "readbacks": 15,
    "cliElapsedMs": 10469,
    "identityChecks": 0,
    "fullSnapshots": 54,
    "localSnapshots": 79,
    "components": [
      {
        "stage": "m2-022",
        "kind": "dynamic-select",
        "elapsedMs": 772
      },
      {
        "stage": "m2-023",
        "kind": "picker",
        "elapsedMs": 320
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 204,
      "get.count": 361,
      "is.visible": 373,
      "is.enabled": 10,
      "get.attr": 12,
      "get.url": 21,
      "fill": 7,
      "click": 14,
      "get.value": 1,
      "scrollintoview": 3,
      "check": 1
    },
    "overlayTransitions": [
      {
        "stage": "m2-009",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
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
  "programElapsedMs": 11694,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "d2da28a756dd32439f525777423dedcaacac6db631339431063d97c08a16c9e5",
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
      "contentHash": "5249936b5d5b6f1377e1122ce7a01a1b7605d7257a748559eee78a95be45f364"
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
      "contentHash": "63276b542cd8819a3bb7de7310328dab12d6e8c14fa2b1fb698f851e8e613eae"
    },
    {
      "kind": "page",
      "id": "table",
      "revision": 1,
      "contentHash": "518150c27e94eca73764849d2934febb3b1daa819b6172b9e728648cde172071"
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
  "deterministicCliCalls": 1008,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### nav-native / M2_BUSINESS / b
~~~json
{
  "systemId": "m2-demo",
  "businessId": "register-b",
  "configDigest": "47fd16f33362efe25a26c089923fc3f66dfa1a40b2f377001b50e5ddb7cb0d88",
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
    "cliCalls": 1006,
    "browserCommands": 1358,
    "snapshots": 133,
    "batches": 204,
    "readbacks": 15,
    "cliElapsedMs": 10698,
    "identityChecks": 0,
    "fullSnapshots": 54,
    "localSnapshots": 79,
    "components": [
      {
        "stage": "m2-022",
        "kind": "dynamic-select",
        "elapsedMs": 764
      },
      {
        "stage": "m2-023",
        "kind": "picker",
        "elapsedMs": 306
      }
    ],
    "cliKinds": {
      "open": 1,
      "batch": 204,
      "get.count": 360,
      "is.visible": 372,
      "is.enabled": 10,
      "get.attr": 12,
      "get.url": 21,
      "fill": 7,
      "click": 14,
      "get.value": 1,
      "scrollintoview": 3,
      "uncheck": 1
    },
    "overlayTransitions": [
      {
        "stage": "m2-009",
        "attempts": 1,
        "observations": [
          "VISIBLE_READY",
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
  "programElapsedMs": 11894,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "47fd16f33362efe25a26c089923fc3f66dfa1a40b2f377001b50e5ddb7cb0d88",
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
      "contentHash": "5249936b5d5b6f1377e1122ce7a01a1b7605d7257a748559eee78a95be45f364"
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
      "contentHash": "63276b542cd8819a3bb7de7310328dab12d6e8c14fa2b1fb698f851e8e613eae"
    },
    {
      "kind": "page",
      "id": "table",
      "revision": 1,
      "contentHash": "518150c27e94eca73764849d2934febb3b1daa819b6172b9e728648cde172071"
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
  "deterministicCliCalls": 1006,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_AUTH / password-only
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "2a46666ce4a64fc0b0d5b43922ca58305210f35282765ba68e832574f0941bfd",
  "status": "AUTHENTICATED",
  "phase": "AUTHENTICATED",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": null,
  "notExecuted": [],
  "writes": [],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 124,
    "browserCommands": 184,
    "snapshots": 22,
    "batches": 38,
    "readbacks": 0,
    "cliElapsedMs": 5076,
    "identityChecks": 0,
    "fullSnapshots": 8,
    "localSnapshots": 14,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 38,
      "get.count": 24,
      "is.visible": 42,
      "is.enabled": 5,
      "get.attr": 8,
      "get.url": 3,
      "fill": 2,
      "click": 1
    }
  },
  "programElapsedMs": 5090,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "2a46666ce4a64fc0b0d5b43922ca58305210f35282765ba68e832574f0941bfd",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "password-only",
      "revision": 1,
      "contentHash": "c25806453fba7935dd54fe20c16a56d024c2b0be84b4890ae3ff175555b130b9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-password-only",
      "revision": 1,
      "contentHash": "a193d93bb69136598e0061ffe1072e8db941c4a7c4dba99bdb52c6ebb79df14d"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "authId": "password-only",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "AUTHENTICATED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 124,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_AUTH / fixed-captcha
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "4f1d5f20b2d3e88982a6e23c2a174a73ffb0cb5eadb8fa20cc4d6b349ed00a37",
  "status": "AUTHENTICATED",
  "phase": "AUTHENTICATED",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": null,
  "notExecuted": [],
  "writes": [],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 160,
    "browserCommands": 236,
    "snapshots": 28,
    "batches": 48,
    "readbacks": 0,
    "cliElapsedMs": 4244,
    "identityChecks": 0,
    "fullSnapshots": 10,
    "localSnapshots": 18,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 48,
      "get.count": 30,
      "is.visible": 54,
      "is.enabled": 7,
      "get.attr": 12,
      "get.url": 4,
      "fill": 3,
      "click": 1
    }
  },
  "programElapsedMs": 4246,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "4f1d5f20b2d3e88982a6e23c2a174a73ffb0cb5eadb8fa20cc4d6b349ed00a37",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "fixed-captcha",
      "revision": 1,
      "contentHash": "026bab5f26965ac651a5cd516dce86e1e9bbf00e88597ce5e3781dce9cfd7126"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-fixed-captcha",
      "revision": 1,
      "contentHash": "e209a7aa937e550b66960a4fbbee7c08ee9d50e71ad926f8e90cf53448a71cc9"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "authId": "fixed-captcha",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "AUTHENTICATED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 160,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_AUTH / request-captcha
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "status": "AUTHENTICATED",
  "phase": "AUTHENTICATED",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": null,
  "notExecuted": [],
  "writes": [],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 192,
    "browserCommands": 286,
    "snapshots": 34,
    "batches": 60,
    "readbacks": 0,
    "cliElapsedMs": 4829,
    "identityChecks": 0,
    "fullSnapshots": 12,
    "localSnapshots": 22,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 60,
      "get.count": 35,
      "is.visible": 68,
      "is.enabled": 8,
      "get.attr": 10,
      "get.url": 5,
      "fill": 3,
      "click": 2
    }
  },
  "programElapsedMs": 4840,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "authId": "request-captcha",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "AUTHENTICATED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 192,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_LOGOUT / password-only
~~~json
{
  "status": "LOGGED_OUT",
  "phase": "LOGOUT",
  "systemId": "m2-demo",
  "businessId": null,
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 22,
    "browserCommands": 33,
    "snapshots": 4,
    "batches": 7,
    "readbacks": 0,
    "cliElapsedMs": 377,
    "identityChecks": 0,
    "fullSnapshots": 2,
    "cliKinds": {
      "batch": 7,
      "is.visible": 7,
      "get.count": 4,
      "is.enabled": 1,
      "get.url": 1,
      "click": 1,
      "close": 1
    },
    "localSnapshots": 2
  },
  "cleanup": "CLOSED",
  "submissionAuthorized": false,
  "programElapsedMs": 378
}
~~~

### final-native / M2_LOGOUT / fixed-captcha
~~~json
{
  "status": "LOGGED_OUT",
  "phase": "LOGOUT",
  "systemId": "m2-demo",
  "businessId": null,
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 22,
    "browserCommands": 33,
    "snapshots": 4,
    "batches": 7,
    "readbacks": 0,
    "cliElapsedMs": 318,
    "identityChecks": 0,
    "fullSnapshots": 2,
    "cliKinds": {
      "batch": 7,
      "is.visible": 7,
      "get.count": 4,
      "is.enabled": 1,
      "get.url": 1,
      "click": 1,
      "close": 1
    },
    "localSnapshots": 2
  },
  "cleanup": "CLOSED",
  "submissionAuthorized": false,
  "programElapsedMs": 320
}
~~~

### final-native / M2_LOGOUT / request-captcha
~~~json
{
  "status": "LOGGED_OUT",
  "phase": "LOGOUT",
  "systemId": "m2-demo",
  "businessId": null,
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 22,
    "browserCommands": 33,
    "snapshots": 4,
    "batches": 7,
    "readbacks": 0,
    "cliElapsedMs": 325,
    "identityChecks": 0,
    "fullSnapshots": 2,
    "cliKinds": {
      "batch": 7,
      "is.visible": 7,
      "get.count": 4,
      "is.enabled": 1,
      "get.url": 1,
      "click": 1,
      "close": 1
    },
    "localSnapshots": 2
  },
  "cleanup": "CLOSED",
  "submissionAuthorized": false,
  "programElapsedMs": 326
}
~~~

### final-native / M2_AUTH_NEGATIVE / wrong-user-control
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "status": "STOPPED",
  "phase": "LOGIN",
  "login": "FAILED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": {
    "phase": "LOGIN",
    "step": "username",
    "code": "AUTH_CONTROL_TYPE_MISMATCH"
  },
  "notExecuted": [],
  "writes": [],
  "cleanup": "CLOSED",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 28,
    "browserCommands": 43,
    "snapshots": 6,
    "batches": 9,
    "readbacks": 0,
    "cliElapsedMs": 3151,
    "identityChecks": 0,
    "fullSnapshots": 2,
    "localSnapshots": 4,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 9,
      "get.count": 6,
      "is.visible": 10,
      "is.enabled": 1,
      "close": 1
    }
  },
  "programElapsedMs": 3151,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 28,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_AUTH_NEGATIVE / captcha-fail
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "status": "STOPPED",
  "phase": "LOGIN",
  "login": "FAILED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": {
    "phase": "LOGIN",
    "step": "captchaReady",
    "code": "CAPTCHA_READY_TIMEOUT"
  },
  "notExecuted": [],
  "writes": [],
  "cleanup": "CLOSED",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 384,
    "browserCommands": 632,
    "snapshots": 93,
    "batches": 155,
    "readbacks": 0,
    "cliElapsedMs": 7250,
    "identityChecks": 0,
    "fullSnapshots": 31,
    "localSnapshots": 62,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 155,
      "get.count": 69,
      "is.visible": 138,
      "is.enabled": 6,
      "get.attr": 8,
      "get.url": 3,
      "fill": 2,
      "click": 1,
      "close": 1
    }
  },
  "programElapsedMs": 11779,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 384,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### final-native / M2_AUTH_NEGATIVE / login-fail
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "status": "STOPPED",
  "phase": "LOGIN",
  "login": "FAILED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": {
    "phase": "LOGIN",
    "step": "loginResult",
    "code": "LOGIN_FAILED"
  },
  "notExecuted": [],
  "writes": [],
  "cleanup": "CLOSED",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 191,
    "browserCommands": 286,
    "snapshots": 35,
    "batches": 60,
    "readbacks": 0,
    "cliElapsedMs": 4003,
    "identityChecks": 0,
    "fullSnapshots": 12,
    "localSnapshots": 23,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 60,
      "get.count": 32,
      "is.visible": 69,
      "is.enabled": 8,
      "get.attr": 10,
      "get.url": 5,
      "fill": 3,
      "click": 2,
      "close": 1
    }
  },
  "programElapsedMs": 4010,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "d2c467238cace0b0b012ea26d066a6643397108132d089c92d8dc8487f973640",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "request-captcha",
      "revision": 1,
      "contentHash": "8659bf2f64a773f472d3b5870bd1a9a6b3ffb74ea5a851e7f05e9bc255a5f4c9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-request-captcha",
      "revision": 1,
      "contentHash": "44677768cc59a908fac3401edf26d710abd49a38e5304c4936ba76f80cc58b73"
    }
  ],
  "httpsCertificateMode": "NOT_APPLICABLE",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "STOPPED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 191,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### auth-tls / M2_AUTH / password-only
~~~json
{
  "systemId": "m2-demo",
  "businessId": null,
  "configDigest": "2a46666ce4a64fc0b0d5b43922ca58305210f35282765ba68e832574f0941bfd",
  "status": "AUTHENTICATED",
  "phase": "AUTHENTICATED",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "NOT_RUN",
  "completedStages": [],
  "fields": [],
  "failedStep": null,
  "notExecuted": [],
  "writes": [],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 124,
    "browserCommands": 184,
    "snapshots": 22,
    "batches": 38,
    "readbacks": 0,
    "cliElapsedMs": 3808,
    "identityChecks": 0,
    "fullSnapshots": 8,
    "localSnapshots": 14,
    "components": [],
    "cliKinds": {
      "open": 1,
      "batch": 38,
      "get.count": 24,
      "is.visible": 42,
      "is.enabled": 5,
      "get.attr": 8,
      "get.url": 3,
      "fill": 2,
      "click": 1
    }
  },
  "programElapsedMs": 3818,
  "submissionAuthorized": false,
  "knowledgeVersion": 2,
  "planDigest": "2a46666ce4a64fc0b0d5b43922ca58305210f35282765ba68e832574f0941bfd",
  "knowledgeSources": [
    {
      "kind": "auth",
      "id": "password-only",
      "revision": 1,
      "contentHash": "c25806453fba7935dd54fe20c16a56d024c2b0be84b4890ae3ff175555b130b9"
    },
    {
      "kind": "page",
      "id": "home",
      "revision": 1,
      "contentHash": "aabb1b4388676f59270bb6698858f284d331c375ccb213300f4f7b2694856baa"
    },
    {
      "kind": "page",
      "id": "login-password-only",
      "revision": 1,
      "contentHash": "a193d93bb69136598e0061ffe1072e8db941c4a7c4dba99bdb52c6ebb79df14d"
    }
  ],
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
  "authId": "password-only",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "AUTHENTICATED",
  "finalBusinessStatus": "NOT_RUN",
  "deterministicCliCalls": 124,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### auth-tls / M2_LOGOUT / password-only
~~~json
{
  "status": "LOGGED_OUT",
  "phase": "LOGOUT",
  "systemId": "m2-demo",
  "businessId": null,
  "modelCallsFromProgram": 0,
  "metrics": {
    "cliCalls": 22,
    "browserCommands": 33,
    "snapshots": 4,
    "batches": 7,
    "readbacks": 0,
    "cliElapsedMs": 344,
    "identityChecks": 0,
    "fullSnapshots": 2,
    "cliKinds": {
      "batch": 7,
      "is.visible": 7,
      "get.count": 4,
      "is.enabled": 1,
      "get.url": 1,
      "click": 1,
      "close": 1
    },
    "localSnapshots": 2
  },
  "cleanup": "CLOSED",
  "submissionAuthorized": false,
  "programElapsedMs": 345
}
~~~

### v033-http / V033_NATIVE_REPORT / 0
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
    "cliElapsedMs": 12018,
    "identityChecks": 0,
    "fullSnapshots": 52,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 805
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 792
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 936
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1155
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3138
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2267
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 971
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1055
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 312
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1868
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1749
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1164
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3244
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
  "programElapsedMs": 27131,
  "submissionAuthorized": false,
  "httpsCertificateMode": "NOT_APPLICABLE",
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

### v033-http / V033_NATIVE_REPORT / 1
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
    "cliElapsedMs": 12995,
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
        "elapsedMs": 755
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 929
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1156
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3973
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2262
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 943
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1218
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 309
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1820
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 2125
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1120
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3164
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
  "programElapsedMs": 29039,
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

### v033-tls / V033_NATIVE_REPORT / 0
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
    "cliCalls": 1044,
    "browserCommands": 1365,
    "snapshots": 55,
    "batches": 220,
    "readbacks": 48,
    "cliElapsedMs": 12465,
    "identityChecks": 0,
    "fullSnapshots": 51,
    "localSnapshots": 4,
    "components": [
      {
        "stage": "choose-org",
        "kind": "dynamic-select",
        "elapsedMs": 779
      },
      {
        "stage": "choose-type",
        "kind": "dynamic-select",
        "elapsedMs": 781
      },
      {
        "stage": "choose-status",
        "kind": "dynamic-select",
        "elapsedMs": 957
      },
      {
        "stage": "choose-async-org",
        "kind": "dynamic-select",
        "elapsedMs": 1157
      },
      {
        "stage": "choose-virtual-org",
        "kind": "dynamic-select",
        "elapsedMs": 3171
      },
      {
        "stage": "choose-tags",
        "kind": "dynamic-select",
        "elapsedMs": 2284
      },
      {
        "stage": "choose-linked",
        "kind": "dynamic-select",
        "elapsedMs": 928
      },
      {
        "stage": "pick-date",
        "kind": "picker",
        "elapsedMs": 1059
      },
      {
        "stage": "pick-editable-date",
        "kind": "picker",
        "elapsedMs": 309
      },
      {
        "stage": "pick-time",
        "kind": "picker",
        "elapsedMs": 1851
      },
      {
        "stage": "pick-datetime",
        "kind": "picker",
        "elapsedMs": 1779
      },
      {
        "stage": "pick-range",
        "kind": "picker",
        "elapsedMs": 1158
      },
      {
        "stage": "pick-datetime-range",
        "kind": "picker",
        "elapsedMs": 3219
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
  "programElapsedMs": 27370,
  "submissionAuthorized": false,
  "httpsCertificateMode": "IGNORE_TEST_CERTIFICATE_ERRORS",
  "executionMode": "DETERMINISTIC",
  "deterministicStatus": "FORM_READY",
  "finalBusinessStatus": "FORM_READY",
  "deterministicCliCalls": 1044,
  "agentCliCalls": 0,
  "agentStatus": "NOT_RUN",
  "totalModelCalls": "UNKNOWN",
  "totalElapsedMs": "UNKNOWN"
}
~~~

### v033-strict / V033_NATIVE_REPORT / 0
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
    "cliElapsedMs": 2973,
    "identityChecks": 0,
    "fullSnapshots": 0,
    "localSnapshots": 0,
    "components": [],
    "cliKinds": {
      "open": 1,
      "close": 1
    }
  },
  "programElapsedMs": 2976,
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
