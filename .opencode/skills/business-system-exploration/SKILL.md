---
name: business-system-exploration
description: M4 按需探索授权测试系统并复用 V2 公共认证、导航、页面、组件知识。
---
# 系统级探索与复用

仅在内网私有模型和授权测试环境使用。先加载 agent-browser 官方 Skill；登录/退出复用 business-login/business-logout。只用原生 CLI；不保存、提交、审批，不使用 JS、eval、CDP 或其它浏览器框架。凭证仅来自本次对话，不写入任何资产、报告或临时文件；真实业务知识不得上传外网。

## 本地知识发现
1. `node scripts/business-project.mjs workspace status`；若尚无 workspace，使用 `workspace init`，不得清理或覆盖旧数据。系统 ID/业务 ID 使用稳定、无敏感信息的逻辑名称。
2. `node scripts/business-project.mjs knowledge discover <systemId> <businessId>`。先看 activePublic、businessRevisions、closure、proposedUsage 和 recommendedMode。PROOF_PRESENT_NOT_CHECKED 只是存在证明指针，不等于已通过准入。存在稳定证明时先执行 business-run inspect；只有实际准入通过才直接运行，不绕过门禁。
3. `node scripts/business-project.mjs knowledge index <systemId> <kind|all> <offset> <limit>`；默认 50，最多 100。只按实际目标读取需要的分页，查询 experience 时根据 subject、outcome、mode、revoked 选择记录；不得一次加载整个 Workspace、原报告或全部 Markdown。
4. `node scripts/business-project.mjs knowledge show <systemId> <kind> <id> <revision> <contentHash>` 精确读取单个修订，保留返回的 ref。哈希不一致、修订冲突、跨系统、证据撤销或不适用则停止复用，报告缺口，不选择近似 ID 或最新候选覆盖稳定配置。
5. 优先沿已验证的认证、导航和组件操作；候选或历史知识只作为探索提示，实际检查适用性。共享 recipe 成功不代表本业务 binding 成功。

## 有目的的实际探索
- 若已有适用认证，按其模式和定位复用；否则实际观察 password-only / fixed-captcha / request-captcha，验证登录页、请求验证码及初始化（适用时）、登录成功特征、失败/过期信号；退出仅在安全独立会话内验证。禁止身份水印强制检查和凭证持久化。
- 沿已有菜单到目标业务；只探索未知分支。实际验证搜索框、Enter、异步结果、非标准控件点击、来源/目的页特征。
- 记录真实 List/Tab/Table/Drawer/Modal/Popup 的作用域及 readyScope、稳定定位、打开关闭条件。优先 snapshot -i -c 或局部 snapshot，使用当前 ref，不保存临时 @eN。
- 公共 component 记录已验证 operation、slots、readback、必要的 dynamic/picker 策略、版本与限制。不可仅凭组件库名称推断操作。相同策略优先复用，业务差异优先绑定而非复制 recipe。
- 实际证据不足时保留 verification.gaps；不删除未知项、不虚构 VERIFIED、不重新实现认证执行器。

## 候选保存
- 使用 `knowledge schema authAsset`、`navigationAsset`、`pageAsset` 或 `componentAsset` 查询对应定义，按返回的 $ref 读取下一项。首次探索的安装目录只需通用 Schema 和工具，页面定位及知识内容来自本轮原生交互。
- 新修订 JSON 保存至 Workspace 外部受控临时工作文件（不含凭证），以 `knowledge put <systemId> <file>` 导入不可变候选。已有修订不覆盖；重复相同字节可安全读取，变更需新 revision。
- 用 `knowledge show ... <contentHash>` 重读实际字节；将选中的 contentRef 数组保存为 selection JSON，使用 `knowledge validate-asset <systemId> <kind> <id> <selection-file>` 验证公共资产闭包。
- 最终报告实际 reused/discovered/updated/unresolved（各项精确 ref、适用性观察、缺口）、原生 CLI 次数、模型次数或 UNKNOWN。discover 的 proposedUsage 是建议计划，不是实际操作证据。
- 不将结构验证、人工填 JSON 或固定脚本记录描述为模型自主探索成功。
