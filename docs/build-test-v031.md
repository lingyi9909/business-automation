# Business Automation V0.3.1 R32—R34 定向整改验证记录

审核基线 fb7aea48026dc4f620cd8cbfa17a1a8ec74ba65c，CONDITIONAL PASS。独立复测250项（197通过、0失败、53平台跳过），本轮只处理R32—R34。

## 原缺陷复现

在审核基线的独立工作树先增加复现用例，不改运行代码：
- R32：旧 text-match 资产，无 namePattern，模拟验证码按钮可访问名称变为倒计时，实际返回 LOGIN/captchaReady/STATE_TIMEOUT。
- R33：导航阶段等待及回读定位仅存在于目标页面，实际返回 DRAFT_REFERENCE_INVALID。
- R34：2026-12-11T09:30Tjunk 原版实际达到 FORM_READY。
三项均复现，修复后相应用例全部通过。R32 修复用例增加经过验证的可选 namePattern；未配置动态名称的旧资产不自动猜测。

## 修复及证据

R32：captchaReady 可选 namePattern（锚定正则，最长128字符），仅作用于同角色状态定位。原始点击仍用精确语义定位；状态检查匹配原名称或动态名称，唯一候选，实际读取 text-match 或原生可见/启用/禁用/勾选状态，名称本身不替代成功确认。请求前未就绪、请求后就绪、填写验证码后再检查，失败优先。补测名称变化、动态倒计时、名称不变、旧配置、独立状态控件、请求失败、两个匹配（含原名称与动态名称同时出现）、状态未确认/丢失、无动态映射、非法模式和实际 disabled 条件。

R33：导航/带 pageRef 的 click 由来源页面定位，waitState、reads 和对应的被动声明按目标页定位；若显式 waitState.pageRef 则须一致。等待时同时核对目标页面特征，避免来源页同名标记提前满足。补测目标页独有等待/回读、被动声明、同名等待标记延迟切换、反向错误引用。

R34：datetime 必须恰有一个 T，日期和时间完整且有效，只接受 YYYY-MM-DDTHH:mm 或 YYYY-MM-DDTHH:mm:ss。补测有效分钟、秒、闰日及非法多段、日期、时间、后缀、时区等；实际 CLI 子进程验证非法输入在 PRECHECK 返回 INPUT_INVALID，CLI 调用0、未创建浏览器会话。

## 实际测试

Mac 独立临时工作树，Node v26.0.0，OpenCode 2.3.0。实际测试代码提交 79b7e299b8da1ff772b09a53577d0f601adea09b，Git tree 3bae648e5ef1e157f0de8fa20fd3f539a091155c，与本地测试 commit c4aff1796fe61ce83bf02cbcb3a273bfc4fa668b 完全一致。

| 验证 | 结果 |
|---|---|
| 原缺陷复现 | 3/3 |
| 修复后原场景 | 3/3通过 |
| 新增专项 | 20/20通过 |
| 资产/运行层/对比工具专项 | 72/72通过，0跳过 |
| Node 全量回归 | 270项，217通过、0失败、53平台跳过 |
| OpenCode debug agents | exit 0，发现 business-browser |
| Git diff --check | 通过（Windows CMD 保留 CRLF） |
| V0.1.11 src/dist/examples、V0.2.3探索 Skill、旧辅助程序、原生 CLI 适配器及权限配置 | 无改动 |

未新增依赖，不改变 FORM_READY、凭证传递、执行确认及提交审批禁用，不修改 Code-Harness，不合并 main，不扩展性能优化。新增测试为模拟原生协议及本地 CLI 入口测试，不代表真实 Windows/agent-browser/私有模型或业务页面验收。真实动态名称配置必须在内网根据实际探索证据填写，未提供真实资产；独立复审通过后执行真实业务及 A/B 对比。内网指南 docs/opencode-v030.md，配置契约 docs/runtime-contract-v030.md。
