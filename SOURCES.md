# 来源与权利清单

本题按即时战术开发需求独立设计，AI 辅助编写程序、关卡、题面和测试。全部坐标、地形、时刻、角色与操作记录均为本题合成数据。成品不依赖远程资源、第三方素材、外部引擎或账号。

| 路径 | 来源与产生方式 |
| --- | --- |
| README.md、brief/README.md | 按委托要求编写的任务、验收与复现说明，关卡、数值和角色均为原创。 |
| starter/index.html、starter/input.js、starter/rules.js | 专为解题者编写的页面、简化 Canvas 地图、输入面板和规则空壳。 |
| reference/index.html、reference/style.css | 原创布局、文字、行内矢量图标和响应式样式，使用本机可用字体。 |
| reference/terrain.js | 用画布路径、渐变、缓存图层及有种子的程序绘图生成山峰、林地、风雪、车辆、道路、塔、警示、灯光和路径标记。 |
| reference/engine.js、reference/ui.js | 独立实现四向寻路、移动仲裁、驻留、天气、护送、回放和界面操作。 |
| tests/orders.json、tests/inspect.cjs、tests/replay.test.cjs | 本题设计的九组指令和自编的逐步导出、回归断言。 |
| tests/browser.py | 自编的可选浏览器验证脚本，调用本机 Playwright 和 Chrome，仓库内不包含这些软件。 |
| evidence/node.txt、evidence/relay.txt、evidence/browser.txt | 成品在本机实际运行测试及状态导出所得的文本记录，附命令。 |
| evidence/start.png、deploy.png、detour.png、win.png、withdraw.png、idle.png、replay.png | 均在 evidence/ 内。对本题桌面游戏实际画面进行离线截图。 |
| evidence/mobile-plan.png、phone.png、landscape.png | 同一 evidence/ 目录，来自本题网页的模拟触屏窗口。 |
| evidence/advance.png | 离线 Chrome 实测分车预置方案，松鸦目标 (13,4)，赤狐跟随。 |
| review/matrix.md、review/playtest.md、review/history.md | 按实际需求、实现、测试记录与试玩观察编写。 |
| LICENSE、SOURCES.md、.gitattributes | 本题许可、该清单及换行与二进制属性设置。 |

项目内原创内容按 [LICENSE](LICENSE) 授权，包括 AI 模型训练、评测及改写加工。Node.js、Python、Chrome、Playwright、操作系统和系统字体均为外部工具或运行环境，未打包其源码、字体文件或二进制程序。
