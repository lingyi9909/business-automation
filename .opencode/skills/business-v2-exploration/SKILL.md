---
name: business-v2-exploration
description: V2 业务专项 Playwright CLI 探索、程序辅助结构模板与分阶段知识沉淀。
---
# V2 业务专项探索

1. 先 `business-lite discover` 复用公共认证、导航、页面与组件知识；未覆盖的页面/字段用 Playwright CLI 在真实作用域内观察，确认控件与等待目标。
2. 定位器采用 Playwright 原生语义与稳定 CSS（含 `frame` iframe 作用域），禁止 `@e12`/`e12` 等快照临时引用。复杂下拉框记录真实交互策略（搜索、精确标记、活跃项、关闭模式）并回读选中值与联动结果。
3. 使用程序辅助生成 V2 结构模板、分阶段写入资产，降低一次性生成完整 Schema 的负担；资产经 `knowledge put` 保存后由 `business-lite activate` 通过 Playwright Library 确定性执行验证生效。
4. 表格类业务必须保留原有行值保护与新增行唯一性；异步联动字段必须记录观察基线与完成标记。仅准备测试表单至 FORM_READY。
