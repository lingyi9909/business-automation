# V0.3.8-playwright 旧知识资产迁移说明（T03）

## 原则
- 旧 agent-browser 资产保留在 `experiment/knowledge-lifecycle-lite` 分支，不做静默修改、不无条件兼容全部历史格式。
- 本分支以 Playwright 为唯一正式执行引擎，不建设双执行引擎，也不在失败时回退到 agent-browser。
- 迁移是显式、逐业务、通过 `business-lite activate` 确定性验证后自动生效的过程；未验证业务保持原有效版本。

## 定位器映射

| 旧表达（agent-browser） | V0.3.8 表达（Playwright） | 说明 |
|---|---|---|
| 快照临时引用 `@e12` / `e12` | 禁止入知识；改用 `getByRole` / `getByLabel` / `getByTestId` / `getByText` / 稳定 CSS | 临时引用仅用于当次 CLI 交互 |
| `--get attr <ref> aria-controls` 手工关联弹层 | `dynamic.scope` + `aria-controls` 归属校验（Playwright `locator`） | Portal 弹层按拥有者定位，拒绝外来弹层 |
| `batch` 命令序列中的轮询/等待 | `locator.waitFor` + `assertRetry` 有界业务状态收敛 | 删除逐字段 CLI 轮询 |
| `click-then-keyboard` 的固定 `pause` | `locator.click` 自动可操作性等待 + 有界 `ArrowDown` 高亮项校验 | 不使用固定 sleep 堆积 |
| `--headed --ignore-https-errors` | `.playwright/cli.config.json` 固定 `headless` + `ignoreHTTPSErrors` | HTTPS 测试自签名证书默认忽略 |

## 迁移步骤
1. 在旧分支导出已生效业务的知识资产（仅结构，不含凭证/真实快照）。
2. 按上表替换所有临时引用与 CLI 专属策略；保持 auth/navigation/pages/components/businesses 分层与声明式参数化，不把业务改写成硬编码脚本。
3. 用 `node scripts/business-project.mjs knowledge put <systemId> <file>` 写入新 revision，收集 selection。
4. 用 `node scripts/business-lite.mjs activate <systemId> <businessId> <selectionFile>` 进行真实确定性验证；返回 `KNOWLEDGE_ACTIVATED` 即生效，`STOPPED` 时按诊断局部修正后重试。
5. 共享组件变更时，已验证业务优先切换，其他业务保持旧版本并自动标记待验证，下次执行自动复验。

## 兼容性边界
- V2 结构化知识契约（`schemaVersion: 2`）保持兼容，新增的 Playwright 定位器语义在编译器与执行器内解析。
- 旧 M4 脚本（`business-run.mjs` 等）仍作为历史基线保留，不参与 V0.3.8 日常执行路径。
