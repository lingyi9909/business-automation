# R28 首次探索交接（操作员人工脱敏，非可执行资产）

仅当第一批独立审核及 R24 内网负例通过后，在授权测试系统中操作。仍只支持操作员辅助；不提前自动登录、写真实业务、提交或审批。操作员控制独立测试会话、手工登录和导航。`run-windows-explore-observe.cmd` 输出 `reports/observation-*.json`，带 `modelInputAuthorized:false`；只供本地审查。可访问名称可能携带真实数据，脚本不会自动完成脱敏。不要把原始报告、截图、URL、身份值、验证码、cookie、ref ID 传给 Agent 或放入草稿目录。没有自动导入路径；人工只提供以下必要结构，未知保留 `null` / `UNVERIFIED`，不要猜测。

| 交接内容 | 记录方式 | 不得记录 |
|---|---|---|
| 系统与授权 | systemId、environment=test、originRef、credentialRef、授权范围/允许菜单及字段、无持久副作用确认状态 | 真实 URL、账号、密码、验证码、认证 token |
| 页面 | 逻辑 pageRef、两项独立脱敏特征、控件角色与名称、数量及唯一性 | URL 参数、真实用户/客户名称、原始快照/ref |
| 登录 | 观察前后的状态分类（UNAUTHENTICATED/AUTHENTICATED_MATCH/AUTHENTICATED_MISMATCH/EXPIRED/LOGIN_FAILED/CAPTCHA_NOT_READY/UNKNOWN）、登录控件的结构化定位、身份匹配规则 | 真实身份或凭证值 |
| 验证码 | 获取按钮定位；点击一次后可独立观察的完成标记、预期状态、等待时限、证据是否已观察；无证据标 UNVERIFIED | 固定验证码值、短信内容、实际账号 |
| 退出 | 退出动作、确认条件、退出前后状态及重新登录标记 | 真实会话 ID/cookie |
| 业务字段 | 字段逻辑 ID、类型、必填、格式、可脱敏值域、对应定位、回读结果是否匹配合成输入 | 真实业务数据 |
| 联动 | 前置阶段、触发字段、受影响页面/字段、稳定与动态分组、等待/重定位、观察证据与未验证项 | 任意命令、实际执行 ref |

## 人工交接示例（纯合成示例，不是真实证据）

```json
{
  "systemId": "system-a",
  "businessId": "business-a",
  "environment": "test",
  "originRef": "test-origin",
  "credentialRef": "test-account",
  "pageRef": "login-page",
  "loginStateBefore": "UNAUTHENTICATED",
  "loginStateAfter": "UNVERIFIED",
  "loginLocators": {
    "username": {"role":"textbox","name":"用户名"},
    "password": {"role":"textbox","name":"密码"},
    "captcha": {"role":"textbox","name":"验证码"},
    "captchaRequest": {"role":"button","name":"获取验证码"}
  },
  "captchaInitialization": {
    "requestObserved": false,
    "completionMarker": null,
    "expected": "UNVERIFIED",
    "timeoutMs": null
  },
  "fieldDependencies": [
    {"sourceField":"category","affectedField":"details","stage":"reveal","reidentify":true,"evidence":"UNVERIFIED"}
  ],
  "noPersistentChange": "UNVERIFIED",
  "operatorReview": "UNVERIFIED"
}
```

该示例是人工交接格式，不是脚本输入或发布授权。将确认的结构按 `docs/business-asset-contract-v020.md` 映射到系统级和业务级 DRAFT；先登记页面及字段，再登记阶段引用，依赖只能指向前序阶段。不确定的引用写 `null` 或 `UNVERIFIED`，不要虚构一个未定义 ID。验证码就绪需要可观察条件，不以固定等待时长或已知验证码替代；失败或未知状态停止，不重试登录。证据只记录脱敏状态和匹配结论，不记录实际值。第二批由研发依据这些人工审查的内容另行设计；不得自行批准、发布或执行资产。
