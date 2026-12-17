# V0.1.8 Node.js 版本兼容性修复

- 运行版本策略统一为正式版 Node.js >=22.16.0，不再限定 22.x；24.x（包括 24.18.0）可通过版本预检。低于最低版本及预发行版本仍拒绝。
- 启动预检、package.json、package-lock.json、启动脚本错误提示及当前使用说明同步修改。Node 版本不支持与非 Windows 平台错误分别报告。
- 三组 Linux 原生 CLI 子进程夹具保持原断言及平台限制，取消仅 Node 22.x 才运行的限制。新增版本边界及非 Windows 入口测试。
- 实际 Linux Node 22.16.0 和 24.11.1 分别运行完整 106 项测试，各 106 通过、0 失败、0 跳过；各自类型检查通过、独立编译 18/18 文件一致、模拟 demo 通过。使用预装锁定版本编译依赖，无新增依赖。日志：build-test-node22-v018.log、build-test-node24-v018.log。
- Windows Node 24.18.0 的版本判定通过自动化预检用例；未在真实 Windows 24.18.0/agent-browser/Chrome 环境运行，不能认定实际浏览器闭环已通过。
- src/ 与 dist/ 逐字节不变，正式 Execute Mode、T15、测试范围、超时、白名单及隔离确认不变。无需降级 Node、安装依赖或新增环境配置。
