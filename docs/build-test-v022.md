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


# R29–R31 定向验收整改记录

独立审核基线 `f0ae60e4dd214aad1294e69ffa8ae8525d1c3f1d`，CONDITIONAL PASS（199项，146通过、0失败、53平台跳过）。本轮仅整改三项，不新增权限、部署配置、运行依赖，不修改 V0.1.11 执行器。

实际执行环境：授权 Mac 独立工作目录，Node v26.0.0，模拟 native CLI。修复测试提交 `04c96f9c33b382e39e84fa16a221c0482236d3ff`，tree `97afe07adb2dd5ba4271dbae494185685e173287`，与本地实际测试 commit `0d59387e4eef49c8d3729486bde4bdbf11abc517` 的 Git tree 完全一致；因本地 GitHub 未配置推送认证，经连接器原子提交并校验 tree。

| 验证 | 结果 |
|---|---|
| 原基线三项缺陷复现（R29/R30/R31 original） | 3/3 失败，均为缺少预期异常 |
| 修复后同三个用例 | 3/3 通过 |
| 登录及探索相关专项测试 | 45/45 通过，0失败、0跳过 |
| 新增定向测试（含原三个复现） | 23/23 通过 |
| Node 全量回归 | 222项，169通过、0失败、53平台跳过，退出码0 |
| git diff --check | 通过 |

R29：新元素必须是明确成功语义的状态标记，且点击获取前不存在；失败、错误、无关标记拒绝，失败与成功同时存在时失败优先。填写验证码后再次校验，已知登录计划复用共享判定。测试覆盖明确失败、无关/预存标记、无 ref 的失败快照、填验证码后失败、旧错误计划以及中英文语义正负例；未知验证码组件仍停止。

R30：单字段、checkbox、batch 回读不一致均抛出 READBACK_MISMATCH，持久化 STOPPED 及 lastFailure（操作、原阶段、错误码、时间、FAILED，无实际/预期值），非零退出，后续只允许 close；回读期间页面变化也停止。不得生成 VERIFIED，失败诊断不被后续拒绝覆盖。

R31：关键点击前后、observe、batch 前及写后、URL 变化、超过60秒未核验时重新校验身份；利用现有快照检查显式登录失效，连续稳定字段无需额外身份 CLI 查询。验证覆盖身份前后变化、同源登录页回现、显式过期、URL 变化、空闲恢复以及连续稳定字段查询次数不增加。不是持续身份监控；同页面不可见身份变化可能在下一核验节点才发现。

不重复历史真实 Windows 性能测试，未访问内网真实系统；Windows Node24、真实 agent-browser、私有模型主动探索及实际验证码表现仍需真实业务试点。研发定向复测通过，不代替独立复审；复审通过后直接进入真实内网业务探索。
