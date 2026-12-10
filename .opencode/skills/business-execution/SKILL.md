---
name: business-execution
description: 日常配置驱动执行、结果解释及停止后的异常分析。
---
# 执行门禁
第一批只允许 `node scripts/business-project.mjs execute` 返回 EXECUTE_MODE_DISABLED；现有 `dist/cli.js execute/resume/verify-release` 同样关闭。不得用 Agent shell、其他 Skill 或已有合成页入口替代真实业务执行。后续执行器仅加载独立审核发布的系统及业务配置，验证系统/环境/任务/身份/会话、输入契约及允许动作，正常路径内部模型调用为0。失败先停，返回脱敏诊断；不得临时改发布资产、自动继续、盲目重试。真实提交审批另行验收。
