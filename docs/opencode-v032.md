# V0.3.2 内网适配与验收指南

仅用于已授权测试环境，FORM_READY 终点，不保存、提交或审批。沿用 Windows Node24、已有 OpenCode V2、私有模型、agent-browser 和 Chrome，无新增运行依赖。参考 [原使用指南](opencode-v030.md)，本文覆盖身份参数及新增导航/动态组件规则。

## 1. 已有资产无需全量迁移
备份 V0.3.1 business-assets/local/，复制到新版同名目录；真实资产不入 Git、不上传外网。启动 run-windows-opencode.cmd。使用 node scripts/business-run.mjs list 和 node scripts/business-run.mjs inspect 实际系统ID 实际业务ID。

R35：已有 login-plan.identity/credentials.expectedIdentity 可保留为兼容字段或不提供；无需读取水印。确认 login.success 是真实认证后页面特征。若历史业务 page.features 仅依赖实际不存在的身份控件，按已有证据改为真实页面特征；不要伪造。身份单项未验证不阻塞，其他必要未知仍阻塞。
R36：搜索式导航按 runtime-contract-v032.md 增加 nav-fill、nav-press、navigate 三个阶段；根据历史真实操作填写搜索框名称、固定词、结果 role/name、目标页特征。如果只有文档而没有实际定位证据，只补充该段观察。旧单次菜单及多级菜单配置继续用原动作。
R37：原生 select 与 choose 不变；Ant 风格非原生下拉使用 dynamic-select，补充实际展开、唯一列表 scope、搜索框（可选）、选项 role、读回方式、可选显示名称映射及联动条件。未知虚拟列表、多选、复杂选择留待实际证据适配。
Agent 应备份并直接修改有证据支持的本地资产，保存后重新读取磁盘再 inspect。未完成必要操作不能伪造 verified；本轮范围外事项保留 deferred 及报告。inspect 通过不是实际成功。

## 2. 对话执行
进入 /business-execute，提供测试系统地址、用户名、密码、固定验证码、已有业务目标及各字段值，无需 expectedIdentity。Agent 匹配配置、inspect 并展示摘要，用户一次确认具体已验证配置和授权范围，然后 stdin JSON 单次运行，正常路径模型不接管页面。示例（虚构值，实际在内网安全序列化）：

    {"environment":"test","address":"https://test.invalid/login","credentials":{"username":"TEST_USER","password":"TEST_PASSWORD","captcha":"TEST_CODE"},"businessData":{"name":"SYNTHETIC-A","category":"org-7","child":"C1"},"confirmDigest":"USER_CONFIRMED_DIGEST"}

以 UTF-8 PowerShell here-string 管道至 node scripts/business-run.mjs run system-a business-a。勿保存凭证文件、勿将凭证放 argv；内网模型/工具/daemon 历史仍可能留痕。FORM_READY 后独立浏览器保留；失败停止，不重试、不自动切换 Agent 操作。需要退出时，同一配置摘要、地址、session 通过 stdin 调用 logout，无需身份值。

## 3. 真实验收（内网）
先跑通一条链路：login 成功页面特征→搜索关键词/回车→结果点击→目标列表/表单→动态下拉展开/搜索/精确选择→联动→稳定 batch→所有输入最终回读→FORM_READY。确认没有用户名读取，metrics.identityChecks=0，modelCallsFromProgram=0，真实选项正确，未执行提交审批。记录失败阶段、逻辑控件 ID、error/detail、CLI/Snapshot/Batch、程序及用户侧耗时。不要用历史合成测试宣称实际提效。
若停止：优先分析报告及资产，已有证据直接适配；只补充失败控件或页面的最小探索。重新 inspect 并由用户确认新摘要，禁止自动重执行。实际不支持的能力单独记录。
对同一真实业务同输入做 A/B：V0.2.3 Agent 操作和 V0.3.2 确定性操作，实际整体耗时、模型/CLI/Snapshot/Batch 次数，不可观测项记 null。

## 4. 研发测试
node --test tests/*.test.mjs（不提供可执行路径时真实 CLI 用例跳过）。代表性本地页面 fixtures/v032/pilot-page.html：无身份文本、动态验证码、异步 heading 搜索、动态 Ant 风格列表、范围外同名选项、联动。仅合成测试数据；页面内 JS 属于测试网站自身业务行为，自动化只通过 agent-browser CLI，无 JS 注入。
可在批准的本地测试环境设置 BA_V032_NATIVE_CLI 为实际 agent-browser 可执行文件绝对路径，运行 node --test tests/business-runtime-v032-native.test.mjs，测试启动独立 localhost 服务和独立浏览器会话；6 个真实页面用例含映射/未枚举值成功、缺失、歧义、回读错误及登录失败。Windows PowerShell 可用 $env:BA_V032_NATIVE_CLI = 'C:\path\agent-browser.exe' 后运行该测试，结束后移除该环境变量；记录 V032_NATIVE_REPORT 和 V032_NATIVE_LOGOUT。生产运行路径仍使用原 Windows 环境发现逻辑，测试专用依赖注入不改变 Windows 正式路径。
