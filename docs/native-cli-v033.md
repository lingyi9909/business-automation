# V0.3.3 原生 CLI 实际探针

Mac / Node26.0.0 / agent-browser 0.45.0 / Chrome。先查看实际 CLI help 与 skills get core --ref commands，再运行本地独立小页面探针。此记录仅验证原生命令，不能替代真实 Ant 组件验收。

| 原生命令（合成测试参数） | 退出码 |
|---|---:|
| `open http://127.0.0.1:60685` | 0 |
| `get count input[data-testid="probe"]` | 0 |
| `get count #scope:has(button[title="Target"])` | 0 |
| `is visible #f` | 0 |
| `find label Probe field fill abc` | 0 |
| `find placeholder Probe placeholder text` | 0 |
| `find role combobox click` | 0 |
| `focus #f` | 0 |
| `get attr #f placeholder` | 0 |
| `get value #f` | 0 |
| `snapshot -s #scope` | 0 |
| `scroll down 350 -s #scope` | 0 |
| `scrollintoview #scope button` | 0 |
| `batch --bail` | 0 |
| `close` | 0 |

后续真实 Ant 操作已另外验证：get attr aria-controls/aria-activedescendant、实际选项 title、focus + Enter、指定虚拟列表内部 scroll、scrollintoview、独立时分秒列与 picker 内部确认。实际 hover 用于预置多选清除。只使用原生 CLI；没有脚本注入或其他浏览器框架。
