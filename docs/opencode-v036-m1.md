# V0.3.6-dev.m1 知识基础设施使用与迁移指南

本版本是 M1 阶段，基于已审核 docs/design-v036（含 R56—R60）。V1 已有业务继续按 V0.3.5 原确定性执行器运行；V2 只支持结构、引用、内容摘要和候选资产保存，不具备 V2 执行、候选准入、promote、rollback 等能力。不要将 STRUCTURE_VALID 当作 FORM_READY。没有新运行依赖；Node24/Windows 实机待验证，Mac Node26 已做真实 Ant 测试。

## 1. 启动与迁移（Windows PowerShell）

安装包目录与知识目录必须分离；不要把真实知识复制进源码仓库或离线程序包。默认工作区 %LOCALAPPDATA%/BusinessAutomation/workspace（非 Windows 为 ~/.business-automation/workspace）。没有显式配置、默认工作区未初始化时，旧入口原样使用安装目录 business-assets/local，保持兼容。

在新安装目录打开 PowerShell，指定独立目录，例如：

~~~powershell
$env:BA_WORKSPACE = 'D:\业务自动化\本地 知识'
node scripts/business-project.mjs workspace init
node scripts/business-project.mjs workspace status
~~~

也可以运行 run-windows-opencode.cmd "D:\业务自动化\本地 知识"，它会设置 BA_WORKSPACE 并初始化，再启动现有 OpenCode。环境变量只影响当前进程/子进程，若希望长期使用可自行保留启动命令或环境变量。不要在迁移前删除旧安装。

若旧知识位于当前安装目录，使用：

~~~powershell
node scripts/business-project.mjs workspace migrate --dry-run
node scripts/business-project.mjs workspace migrate
~~~

若旧程序在另一个安装目录，显式指定旧 local 目录：

~~~powershell
node scripts/business-project.mjs workspace migrate 'D:\旧版程序\business-assets\local' --dry-run
node scripts/business-project.mjs workspace migrate 'D:\旧版程序\business-assets\local'
~~~

preview 返回文件数、Markdown 数及完整逐文件 SHA256 清单，仅内网查看。实际复制全部合法普通文件和空目录，包括固定10资产文件之外的额外 Markdown、嵌套笔记、脱敏报告；目标 workspace/legacy/business-assets/local。源文件原字节不修改、不删除。若已迁移且完全一致，返回 ALREADY_MIGRATED；源/目标差异返回 WORKSPACE_MIGRATION_CONFLICT，拒绝覆盖。新版 inspect 仍读取原10文件并使用原 V1 digest，额外 Markdown 不参与执行摘要。

旧知识如有单独补充目录（必须是用户明确指定的本地文件夹），可保留原内容：

~~~powershell
node scripts/business-project.mjs workspace migrate-notes 'D:\内网资料\补充经验' 'additional-notes'
~~~

目标 legacy/notes/additional-notes。只作为 Agent 理解的本地经验，不自动转为执行 JSON。请先保证源中没有密码、验证码、Cookie、原始敏感快照；工具不是完整秘密扫描器。涉及敏感旧笔记先人工留在受控内网备份，不能丢失或外传。符号链接/非法 Windows 路径/大小上限（单文件16 MiB、总512 MiB、10000文件；JSON2 MiB）等阻塞复制，不静默跳过。macOS 有 /tmp、/var 等系统符号链接时使用实际 canonical 路径（测试使用 realpath）。M1 采用同目录临时文件+原子不覆盖硬链接发布，文件系统需支持硬链接（Windows 常见 NTFS，未做实机验收）。本地 writer lock 防止同时维护；若进程意外终止遗留 .maintenance-lock，确认无正在运行的维护程序再人工清理；不要直接删除知识修订。

## 2. 继续执行历史业务

~~~powershell
node scripts/business-project.mjs asset-root
node scripts/business-run.mjs list
node scripts/business-project.mjs validate demo-system demo-business
node scripts/business-run.mjs inspect demo-system demo-business
~~~

上述 demo ID 只是示例，请替换已有 V1 ID。asset-root 返回当前实际 V1 根目录；scaffold 使用安装目录模板，创建到该根目录，探索 Skill 按 root 填写旧格式，避免在升级目录中重新沉淀。继续原 /business-execute 确认摘要与 stdin JSON run 流程。无需重新完整探索。V0.3.5 的 HTTPS、DETERMINISTIC/AGENT/HYBRID 报告、FORM_READY_ONLY 不改。当前 workspace 没有迁移资产时不暗中回到旧目录；执行 migrate 或明确使用未初始化旧环境。

## 3. 六类 V2 草稿、模板及闭包检查

标准模板与完整示例唯一来源为 docs/design-v036/workspace-example.json；运行时读取审核通过的 knowledge.schema.json（安装包须保留 docs/design-v036/）。模板命令返回对应六类的虚构 draft，不写入工作区：

~~~powershell
node scripts/business-project.mjs knowledge template auth
node scripts/business-project.mjs knowledge template navigation
node scripts/business-project.mjs knowledge template page
node scripts/business-project.mjs knowledge template component
node scripts/business-project.mjs knowledge template business
node scripts/business-project.mjs knowledge template experience
~~~

虚构示例导入（测试 workspace，切勿混同真实内网）：

~~~powershell
$result = node scripts/business-project.mjs knowledge example | ConvertFrom-Json
$result.selection | ConvertTo-Json -Depth 10 | Set-Content -Encoding utf8 "$env:BA_WORKSPACE\example-selection.json"
node scripts/business-project.mjs knowledge validate demo-system register-a "$env:BA_WORKSPACE\example-selection.json"
node scripts/business-project.mjs knowledge validate demo-system register-b "$env:BA_WORKSPACE\example-selection.json"
node scripts/business-project.mjs knowledge validate-asset demo-system auth password-only "$env:BA_WORKSPACE\example-selection.json"
node scripts/business-project.mjs knowledge validate-experience demo-system example-note 1
node scripts/business-project.mjs knowledge catalog demo-system
node scripts/business-project.mjs knowledge list
~~~

此示例 selection 含多个对象，使用 UTF-8 保存（支持 PowerShell 5.1 的 UTF-8 BOM）。知识 put 单个文件：

~~~powershell
node scripts/business-project.mjs knowledge init-system demo-system
node scripts/business-project.mjs knowledge put demo-system 'D:\本地草稿\candidate.json'
~~~

put 按实际 JSON 字节生成 contentHash，写入 candidates/<kind目录>/<id>/rN.json；experience 独立写入 experience/<id>/rN.json。相同修订字节一致幂等，不一致拒绝；修改必须新 revision。selection 只包含 contentRef（kind/id/revision/contentHash），可覆盖当前 catalog 的指定候选引用，resolve 仅加载实际依赖闭包。检查页/认证/导航/组件槽位、字段类型/依赖/观察预期、显式 stage 与新增行别名、最终读回覆盖、引用冲突/循环/跨系统及 locator。experience 验证精确目标 hash 与声明 coverage/报告 hash，不解释为真实运行证明。返回 KNOWLEDGE_STRUCTURE_VALID、contentDigest、实际资产修订清单、必要 gaps、NOT_ASSESSED、executionAuthorized:false、cliCalls:0。contentDigest 是 M1 内容闭包摘要，**不是**未来 M2—M4 的 planDigest/admissionDigest，不能用来执行 V2。完整生产 lowering、运行态选择、候选证据准入和 promotion 未实现。Catalog 仅初始化/读取/一致性校验；不开放激活或覆盖。即使手工写入 stable v2 指针，M1 的 business-run 也拒绝执行。

## 4. 备份与恢复

~~~powershell
node scripts/business-project.mjs workspace backup 'D:\业务自动化\备份\M1-001'
# 恢复到一个尚不存在的独立目录，原工作区不覆盖
$env:BA_WORKSPACE = 'D:\业务自动化\恢复 知识'
node scripts/business-project.mjs workspace restore 'D:\业务自动化\备份\M1-001'
node scripts/business-project.mjs workspace status
~~~

备份目录 data/ + manifest.json；包含 workspace marker、系统/候选/经验、legacy、报告及用户附加普通文件，排除备份目录自身和维护锁。恢复前核对全部文件与目录清单、SHA256；损坏或目标已存在拒绝。恢复到新路径并核对后切换 BA_WORKSPACE，不自动覆盖现用数据。程序升级只替换安装目录，保留 BA_WORKSPACE；重启时无需重新导入。备份源/目标不得互相包含（仅允许备份放在 workspace/backups/独立子目录）。Mac Node26 的中文空格路径、备份恢复、冲突及升级删除旧安装模拟已测试，Windows Node24/NTFS 实机需另验收。

## 5. 目录例

~~~text
本地 知识/
  workspace.json
  systems/demo-system/
    catalog.json                 # active=[]，verifiedBusinesses=[]
    candidates/
      auth/default/r1.json
      navigation/open-hub/r1.json
      pages/form-a/r1.json
      components/select-exact-input/r1.json
      businesses/register-a/r1.json
    experience/example-note/r1.json
  legacy/business-assets/local/
    systems/...
    businesses/...
    reports/...
  legacy/notes/additional-notes/...
  reports/
  backups/
~~~

实际真实知识及内容均留内网，本仓库只保留虚构 fixture 和模板。不要把工作区或输出的真实摘要/定位/笔记作为外网研发资料。
