# V0.3.3 内网局部适配与测试

沿用 opencode-v032.md。先备份 business-assets/local；不要上传真实资产或凭证。不要覆盖已经验证的登录和导航。新版资产按 runtime-contract-v033.md 配置。仅针对真实失败控件定向补充探索，保留证据、写回磁盘、重读、validate、inspect。列表和 Drawer 同名时分别设置 page.scope；匿名 Select 使用已验证相对定位；Portal 用 aria-controls 动态关联；真实选项以实际可视元素匹配。未实现/验证的能力按矩阵记录。不要清空必要 unverified。

Windows Node24 运行依赖仍为原有 Node/OpenCode/agent-browser/Chrome，无 Ant/React 运行依赖。run-windows-opencode.cmd 启动；node scripts/business-run.mjs list；node scripts/business-run.mjs inspect 系统ID 业务ID；READY 后 /business-execute，沿用对话凭证和一次摘要确认。执行终点 FORM_READY，不提交、保存、审批。失败仅查看诊断和资产，不盲目重试任务。

## 独立真实 Ant 测试

fixtures/v033 是独立测试应用。外网开发机进入该目录 npm ci；将已安装测试依赖按内网规程离线携带（测试专用，不放到运行包）。从项目根目录配置 BA_V033_NATIVE_CLI 为实际 agent-browser 可执行文件绝对路径，运行 node --test tests/business-runtime-v033-native.test.mjs。Windows PowerShell 用 $env:BA_V033_NATIVE_CLI='C:\path\agent-browser.exe'；macOS 以环境变量前缀执行。测试本地启动 React/Ant 5.27.6 服务，不访问真实业务。测试运行后关闭专用测试会话，实际业务执行成功则保留表单。全量测试 node --test --test-concurrency=1 tests/*.test.mjs；未配置实际 CLI 时相关用例跳过。R38—R43 的最终结果以实际测试报告为准。新增标准16字段链路含 Table/Modal/重复 Drawer、备注清空、预置多选、日期输入及只读日期时间范围；内网测试仍需逐项确认现有组件行为和实际版本。
