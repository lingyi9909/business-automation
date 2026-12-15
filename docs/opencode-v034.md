# V0.3.4 内网使用与局部适配

延续 opencode-v033.md，新增 R44—R47 契约见 runtime-contract-v034.md。先备份现有 business-assets/local；不上传真实资产和凭证，不覆盖正常登录与导航。

1. 使用 Windows Node24、实际内网 agent-browser / Chrome / OpenCode V2，运行 run-windows-opencode.cmd。node scripts/business-project.mjs status 应为 0.3.4。
2. 已有资产优先局部适配：Drawer/Modal 若只验证可见，应实测动画结束 CSS，配置 readyScope 和明确开关 pageRef/overlay；已有关闭标记验证实际隐藏，不要求 DOM 删除。
3. page.scope 与字段 scope 按相对层级拼接，匿名 role/name 继承有效 scope；备用策略不能跨容器。仅实际存在且唯一的辅助 input 可用于 aria-controls 属性读取。
4. Select/Picker 若 Portal 归属不明确，实际观察 aria-controls 或目标活动状态 + 唯一新面板规则；不擅自打开已有面板，不为通过 inspect 清除必要 unverified。虚拟滚动步长由真实容器证据确定。
5. 保存配置、重读、validate、inspect；READY 后用户确认具体 digest，仍以对话提供账号密码验证码。执行 /business-execute 或现有 run stdin JSON。正常执行内部模型调用0，FORM_READY 终点保留浏览器，不提交保存审批。失败时核对报告和资产，不盲目重复整个任务。

## 测试复现

真实 Ant 测试应用仍在 fixtures/v033；Ant Design 5.27.6、React 18.3.1、Day.js 等仅为测试依赖，不进入内网运行包。外网测试机在该目录 npm ci，按内网规程离线携带测试依赖。Mac 实测 Node26.0.0、OpenCode2.3.0、agent-browser0.45.0、Chrome；Windows Node24/真实内网版本仍待复验。

PowerShell 设置环境变量（路径使用实际本地 CLI）：

    $env:BA_V032_NATIVE_CLI='C:\path\agent-browser.exe'
    $env:BA_V033_NATIVE_CLI=$env:BA_V032_NATIVE_CLI
    $env:BA_V034_NATIVE_CLI=$env:BA_V032_NATIVE_CLI
    $env:BA_V034_SCOPED='1'
    $env:BA_V034_ROUNDS='3'
    node --test tests/business-runtime-v033-native.test.mjs
    Remove-Item Env:BA_V034_ROUNDS
    $env:BA_V034_OVERLAYS='10'
    node --test --test-name-pattern='business 0' tests/business-runtime-v033-native.test.mjs
    Remove-Item Env:BA_V034_OVERLAYS
    node --test --test-concurrency=1 tests/business-runtime-v034-negative.test.mjs
    node --test --test-concurrency=1 tests/business-runtime-v032-native.test.mjs

真实浏览器专项串行执行，不并行争抢桌面焦点。默认全量 node --test --test-concurrency=1 tests/*.test.mjs，不设置上述原生测试变量时原生用例跳过。测试使用真实组件库的本地独立应用，不访问内网实际业务，测试结束清理专用会话。正式复审依据实际测试报告，不以模拟/结构通过代替真实验收。
