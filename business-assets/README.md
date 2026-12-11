# 资产目录
`templates/` 仅通用示例，DRAFT，不在 OpenCode Skill 搜索路径。运行 `node scripts/business-project.mjs scaffold <systemId> <businessId>` 后，本地生成 `local/systems/<systemId>/` 与 `local/businesses/<businessId>/`，同系统复用登录退出资产。`local/` 不入库。真实地址、凭证或实际身份不进入模板；第一批只有草稿创建与结构检查，没有发布/执行工具。人工批准后的 Skill 发布是后续独立门禁，不通过复制草稿实现。

V0.2.1：状态以 JSON 头信息为结构依据，Markdown 固定草稿头不授予发布。定位键可为 username/password/captcha，但结构只允许 role/name 或未验证标记；不保存凭证值。非空引用须存在，依赖指向前序阶段。原始观察报告不得复制到此目录。
