# Business Automation V0.1.0 — M02 基础原型

目标依据：Business Automation V1.0 研发实施计划 V1.2，以及阶段审核补充约束。本包是独立原型，不修改 Code-Harness；不是最终 V1.0 发布包。

## 离线运行模拟测试
要求已批准的 Node.js 22.16.x 或兼容的 22.x。已编译 JavaScript 位于 dist/，运行不需要 npm install、联网、TypeScript 编译器或模型。

在 PowerShell 解压并进入本目录：

```powershell
node --version
node dist/cli.js validate-config examples/pilot-business/config.json
node dist/cli.js demo
node --test tests/*.test.mjs
```

`demo` 只使用模拟页面，无真实浏览器、提交、审批。输出 `FORM_READY` 表示模拟表单校验完成，不表示业务已提交。`NOT_CONFIRMED` 表示未确认真实业务状态。

## 内网环境采集
在获得企业批准后运行 `./scripts/check-environment.ps1`（只读版本探测，Windows 未实测）；结合 `docs/environment-validation.md` 手工验证 TeamAI、模型和 agent-browser 能力。请勿传出账号、密码、Cookie、Token、内网敏感页面或其他机密。企业外网隔离仅能由实际内网运行验证。

## 目录
- src/runner.ts：有限配置解释器、程序级校验、业务参数解析、页面及定位检查、回读校验、结构化结果。
- src/mock.ts：模拟 Browser Adapter。
- src/browser-probe.ts：原生可执行程序版本/帮助探测原型（非真实页面适配器）。
- examples/：模拟商户新增配置及业务参数，非真实业务。
- tests/：单元/模拟测试。
- dist/：已编译 JS 和类型声明。
- docs/：环境、配置、测试报告及剩余任务。

## 明确边界
目前仅允许 prepare-create，支持 assert/wait/fill/select/read（read 只记录存在性证据，不输出字段值）；不支持真实页面导航、提交、审批、身份认证、持久化检查点和恢复、TeamAI 工作流。程序级严格结构校验替代外部 Schema 库，配置暂用 JSON，不实现 YAML。摘要校验仅提供独立发布记录比对；发布目录的可信性、ACL 和执行前强制校验尚未完成，禁止用于真实业务。不要将模拟的表单操作安全性视为真实页面写入安全性（例如自动保存及字段联动）。

重新编译需要已批准的 TypeScript 与 Node 类型依赖；本次使用环境预装的编译器，未下载依赖。部署不需要编译。完整 Windows 离线安装包留待 M06。
