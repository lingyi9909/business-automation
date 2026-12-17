---
description: 直接使用 agent-browser 自主探索授权测试系统
agent: business-browser
subagent: false
---
加载 business-exploration，优先加载 agent-browser 官方 Skill，需要登录或退出时加载对应公共 Skill。优先加载 business-system-exploration、business-v2-exploration，按 V2 知识发现、实际复用和候选编译流程工作；V1 历史草稿流程仅按需使用。已有稳定 V2 优先走 business-execution；候选按 R60 用户确认后验证。：用户提供测试系统地址、测试用户名、密码、固定验证码、目标业务及操作要求；已提供的信息不再询问，缺少必要项才询问，不要求创建本地配置、登记凭证或按钮白名单。自行生成无敏感信息的逻辑系统及业务 ID。直接使用 agent-browser 原生 CLI，完成登录、导航、表单准备、回读、资产草稿生成、inspect、证据适配及再次检查。无需逐次确认普通操作，不让用户手动提供快照；禁止真实业务保存、提交、审批及正式执行。不要回显或持久化本次凭证到项目资产。
