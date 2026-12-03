# 配置协议 v0.1（原型）

采用 JSON 单文件便于在无额外依赖情况下验证；最终资产包拆分为 manifest/fields/locators/stage 配置及 Schema，待 M02 完整设计审查。

- 固定 environment=test、stage=prepare-create，任务绑定 businessType/version/session。
- fields 支持 required、maxLength、enum；拒绝未知字段。
- locators 支持 exact role/name 和唯一匹配；heading 作为页面特征。动态引用只能在运行时产生。
- steps 支持有限操作，参数仅允许 `${businessData.<已声明字段>}`，禁止任意表达式。
- 每步重新确认页面特征及元素唯一性；最后回读所有填写字段。
- 失败停止后续操作；已执行的模拟填写不会回滚。真实页面的自动保存风险尚未验证。
- 配置摘要比对由 verify-release 命令提供，演示故意允许使用未发布 mock 配置；真实执行入口尚未开放。

后续约束：真实 adapter 必须基于实际命令格式实现唯一性、超时、会话、域名及权限隔离。不得将网页字符串直接解释为命令；提交和审批分阶段独立授权；状态机及写入意图持久化完成前禁止开启真实写动作。
