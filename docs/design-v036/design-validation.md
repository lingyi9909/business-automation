# 设计阶段核对记录

以下首段为原设计提交 b7c5973ee1586e108b5f26059cb36c5e547d9231 的历史检查；当前 R56—R60 设计复审检查以文末增量记录为准。

基线 GitHub Commit fa491f67c3c004e9725c95fd8aad1779f176fa75；本地基线 Commit 5211cd5196abc1610e22c9c98a3a61867335c2c1，Tree ef615e2136f18b02116ee91de32a2f36095408a5 一致。原 PR #1，未合并 main。仅基于仓库虚构夹具与公开组件能力设计，不读取真实内网业务资产。

## 源码核对

当前运行路径及其直接依赖、业务模板、四个 Skill、AGENTS.md、命令、V030—V035 契约和实际报告已检查；对 scripts/src/tests/fixtures 的62个受版本控制文件盘点了依赖及职责，进一步查看旧 explore/login/observe helper、Windows discovery、compare/report 等。历史 src/dist 合成 runner 及旧验收日志不作为新设计实现依据；不声称逐行复审所有历史生成代码。V035 旧报告与现行行为冲突时以现行源码为准。

原生 CLI 0.45.0 的 type/fill/press help 已实际读取：type 支持 --clear、--delay、-- 分隔参数；fill 为整体替换；press 是当前焦点按键，必须受目标约束。这是能力发现，不是 Type-Enter 真实事件/业务执行通过。Windows Node24 实际 CLI 版本仍需现场确认。

## 已执行的设计验证

在外网 Mac 临时独立 Python venv 使用 jsonschema 4.26.0，仅用于设计检查，不写入 package.json/lock，不新增运行依赖。检查结果：

| 项目 | 结果 |
|---|---|
| Draft 2020-12 meta-schema | PASS |
| 六类知识的17个虚构资产 | 17/17 结构通过 |
| workspace marker/catalog | 2/2 结构通过 |
| active 精确修订存在、唯一 ID、同一系统 | PASS |
| 引用闭包、认证控制和 marker、route 连续性 | PASS |
| 两业务组件 slots 合并、类型、前序依赖 | PASS |
| A/B 相同 auth/公共导航/组件引用 | PASS |
| 示例状态 | 全部 UNVERIFIED；禁止直接执行 |
| 8个结构反例 | 8/8 被拒绝 |

反例：未知 rawCommand、VERIFIED 无证据、auth 引用错误 kind、type-enter 搭配 fill、缺 activeOptionCss 的归属策略、portal 缺 parent、登录缺 captcha 控制、verified-blur 缺 blurKey。结构 Schema 不能替代第3节的跨对象语义校验、实际页面证据、资产适用性和运行器支持判断。

结构检查复现（测试机已有 jsonschema 时，仓库根目录）：

~~~python
import json
from pathlib import Path
from jsonschema import Draft202012Validator as V
p = Path("docs/design-v036")
s = json.loads((p / "knowledge.schema.json").read_text(encoding="utf-8"))
w = json.loads((p / "workspace-example.json").read_text(encoding="utf-8"))
V.check_schema(s)
for a in w["assets"]:
    V(s).validate(a)
for k in ["catalog", "workspace"]:
    V({"$schema": s["$schema"], "$defs": s["$defs"],
       "$ref": "#/$defs/" + k}).validate(w[k])
~~~

引用闭包等为本次单独的离线设计探针，不是正式 resolver/编译器实现；正式研发必须将这些检查和反例固化为自动回归。未运行 V036 原生业务、未实现 Type-Enter、未进行真实内网探索或迁移；本次只申请技术设计审核，不申请运行验收。


## R56—R60 设计复审增量检查

审核基线 b7c5973ee1586e108b5f26059cb36c5e547d9231（Tree c829924857918222d67d7159bf4fa84ec05392ce）。仍只修改 docs/design-v036/，不改 V0.3.5 运行版本、代码、已有 Skill 或历史资产。Schema v2 尚为未发布设计。

实际使用同一个临时 Python venv、jsonschema 4.26.0，执行本目录的 validate-design.py，退出码0。

| 检查 | 实际结果 |
|---|---|
| Draft 2020-12 元结构 | PASS |
| 六类虚构资产 | 22/22 PASS |
| workspace/catalog | 2/2 PASS；稳定 catalog 空 |
| 引用闭包、三类认证、导航连续性 | PASS |
| 双业务共享引用、write/observe、三种观察预期 | PASS |
| A 复杂阶段及新增行引用、B 简单编排、最终全字段覆盖 | PASS |
| 结构反例（含原8项修订） | 27/27 拒绝 |
| 额外合法结构（两种行身份、exact-input marker） | 3/3 PASS |
| 跨对象语义反例 | 6/6 拒绝 |
| 合成候选 manifest/稳定 proof/成功经验形状 | PASS |
| 空准入证据、成功经验缺 proof 字段 | 5/5 拒绝 |
| 摘要分离代数检查 | PASS；更改选定证据 hash 或配置 revision 改变对应摘要，追加 proof 不纳入原摘要 |

复现：在外网设计测试机安装 jsonschema 后执行 python docs/design-v036/validate-design.py。此脚本只针对虚构示例与离线契约探针，不是生产 resolver/compiler，不需要引入 Node 运行依赖。合计32个结构/准入形状反例、6个跨对象反例。合成 proof/hash 不写入示例 workspace，也不作为真实证据。当前示例所有知识保留必要 gaps，不存在可运行候选或稳定知识。

对应真实 Ant 正负例、认证三模式、候选状态转换、动态行重定位及完整历史 Markdown 迁移/升级哈希核对已纳入 C13—C18 和 T01—T12；本设计阶段未运行真实浏览器、未实现或测试生产状态机/迁移器，不宣称内网验收通过。独立设计审核通过后才进入 M1—M5 正式研发。
