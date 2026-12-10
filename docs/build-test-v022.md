# V0.2.2 研发验证记录（候选，待独立审核）
验证基线：V0.2.1 `45eca4b9b85303b376dd6c86e77f9ec153e46860`。
实际测试提交：`a9bd3226cb3bc3b63aaec13d3e734dc66fef817f`。在授权 Mac 的独立临时 clone 执行，Node v26.0.0、OpenCode v2.3.0。未使用真实业务系统或凭证；未安装额外工具。
 
| 检查 | 实际结果 |
|---|---|
| node --check scripts/business-explore.mjs | PASS（692b477 代码，与 a9bd322 一致） |
| node --test tests/business-explore-integration.test.mjs | 6/6 PASS，0 FAIL，0 SKIP（692b477） |
| node --test tests/*.test.mjs | 199 项，146 PASS，0 FAIL，53 平台 SKIP（a9bd322），exit 0 |
| opencode debug agents | exit 0，实际发现 business-browser（a9bd322） |
| GitHub compare 45eca4b..a9bd322 | 34 commits ahead；24 files；src/、dist/、examples/ 无改动 |
 
专项端到端是替身 native CLI JSON 协议，不是真实 Chrome；覆盖 ref 重编号、验证码获取及独立就绪标记、身份匹配、系统 DRAFT 生成、batch+回读、checkbox readback、退出确认及记录、已知登录计划复用、拒绝提交、失败停止、跨 origin。原 177 项基础回归保留，替换旧 R24 不允许任何 Shell 的断言为本轮明确授权的受控命令。
 
实际 Windows/Node24、内网 OpenCode 具体版本的 shell scanner/权限及 Command/Skill 发现、agent-browser.exe 的 JSON/Chrome/真实登录、私有模型主动探索与业务资产质量仍待独立审核和内网实测。Mac 无 agent-browser 命令，未运行真实浏览器，也未重跑历史 Windows 性能测试。未知验证码模式、跨域认证和无法唯一定位的组件先停止。已知凭证值不返回模型，不能保证 daemon/OS 不可见；安全按钮需事先确认无持久副作用。没有正式业务提交、审批、发布或执行授权。此记录不声称独立审核已通过。
