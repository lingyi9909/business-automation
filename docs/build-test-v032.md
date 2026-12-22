# V0.3.2 R35—R37 研发验证报告（待独立审核及真实内网试点）

基线 3cedfa3fda5214730aed896437baaecf0bffff84，feature/m02-deterministic-runner / PR #1。Mac 独立工作树，Node v26.0.0、OpenCode 2.3.0、实际 agent-browser 0.45.0 与本机 Chrome。CLI 临时独立安装，无项目新增运行依赖。未取得真实内网业务资产或凭证。

## 实际验证

| 验证 | 结果 |
|---|---|
| 最终全量（启用实际 CLI） | 303项，250通过、0失败、53历史平台跳过 |
| 本轮新增模拟/契约测试 | 27/27通过 |
| 新增实际 agent-browser 页面测试 | 6/6通过 |
| OpenCode debug agents | exit 0，发现 business-browser |
| 原 V0.1.11 src/dist/examples、V0.2.2可选辅助程序、权限配置 | Git diff 无改动 |
| Git diff --check（Windows CMD CRLF） | 通过 |

命令：BA_V032_NATIVE_CLI=/tmp/ba032-cli/node_modules/.bin/agent-browser node --test tests/*.test.mjs；实际退出码0。未设置该测试环境变量时，6项真实CLI测试跳过。新增33项，原两项身份不匹配预期按R35改为无身份核验成功，保留原用例数量。

R35：无identity资产可编译，无可读用户名正常登录，身份调用0，旧身份配置兼容，登录失败/会话失效/跳回登录页停止，实际退出不需用户名。
R36：固定关键词、上下文绑定回车、异步搜索结果、heading实际点击、目标页验证；多级及generic普通控件已模拟验证。
R37：原生select/固定choose回归，动态范围、精确匹配、搜索、映射、无需枚举、列表关闭、联动及最终回读。实际浏览器发现两处协议差异并修复：scoped snapshot 的 refs 字典可保留全局引用（只选当前局部快照树实际ref）；alert 无 ref 时可用精确被动状态节点作为失败证据。未放宽回读、唯一性或停止规则。两处均有新增回归。

## 真实 CLI 合成应用执行数据（不是实际内网业务或A/B收益）

| 场景 | 状态/诊断 | 程序ms | CLI | Snapshot | Batch | 回读 | 身份检查 | 内部模型 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 映射参数 | FORM_READY | 6103 | 79 | 31 | 40 | 9 | 0 | 0 |
| 未枚举参数 | FORM_READY | 5948 | 79 | 31 | 40 | 9 | 0 | 0 |
| missing-option | DROPDOWN_OPTION_NOT_FOUND | 12823 | 173 | 79 | 83 | 0 | 0 | 0 |
| ambiguous-option | DROPDOWN_OPTION_AMBIGUOUS | 5388 | 57 | 21 | 25 | 0 | 0 | 0 |
| wrong-selection | READBACK_MISMATCH | 5952 | 68 | 25 | 30 | 1 | 0 | 0 |
| login-fail | LOGIN_FAILED | 4262 | 20 | 5 | 7 | 0 | 0 | 0 |

首个成功用例实际报告节选（仅合成业务标识）：

```json
{
  "systemId": "pilot-system",
  "businessId": "pilot-dynamic",
  "status": "FORM_READY",
  "phase": "FORM_READY",
  "login": "VERIFIED",
  "identityVerification": "NOT_REQUIRED",
  "navigation": "VERIFIED",
  "completedStages": [
    "search-fill",
    "search-enter",
    "navigate",
    "category",
    "stable",
    "verify"
  ],
  "fields": [
    {
      "stage": "category",
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "stable",
      "parameter": "name",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "stable",
      "parameter": "child",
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
      "parameter": "category",
      "result": "VERIFIED",
      "final": false
    },
    {
      "stage": "verify",
      "parameter": "child",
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
      "parameter": "category",
      "result": "VERIFIED",
      "final": true
    },
    {
      "stage": "verify",
      "parameter": "child",
      "result": "VERIFIED",
      "final": true
    }
  ],
  "failedStep": null,
  "notExecuted": [],
  "cleanup": "SESSION_RETAINED_FOR_INSPECTION",
  "modelCallsFromProgram": 0,
  "externalModelCalls": null,
  "userElapsedMs": null,
  "metrics": {
    "cliCalls": 79,
    "browserCommands": 157,
    "snapshots": 31,
    "batches": 40,
    "readbacks": 9,
    "cliElapsedMs": 4877,
    "identityChecks": 0
  },
  "programElapsedMs": 6103,
  "submissionAuthorized": false
}
```

两次成功均达到 FORM_READY、最终3字段回读一致、保留专用浏览器；显式退出 LOGGED_OUT 后关闭。其他四个真实用例停止并关闭，未执行后续业务动作。未实际提交/审批。真实页面由本地独立 localhost 服务提供，HTML 的脚本属于测试应用本身，不是自动化注入。所有自动化只调用 agent-browser CLI。

## 兼容与剩余边界

真实内网 Windows Node24/私有模型、用户实际 Ant 版本及组件语义尚待验证；本地页面为 Ant 风格合成应用而非 Ant 库或用户真实系统。实际测试CLI为Mac 0.45.0，需确认内网已安装版本支持focus、press、get count、snapshot -s等。未预先声明真实提效，整体用户耗时及外部模型调用数未知。多选、虚拟滚动/分页、非唯一scope等能力未实现。只适配实际探索证据；使用新版契约与内网指南，无须上传真实资产或完整重探索。未修改Code-Harness、未合并main、未引入新运行框架；仍以FORM_READY为终点。独立审核通过后真实内网试点。
