# 雪线中继 · Frost Relay

一张雪谷、两台救援车、一支运输队。先把两台车分派到不同的中继塔，等两座塔都亮起来，再决定在何处接应车队。风雪按固定时刻封路，可以重开同一局比较不同策略。

![分兵前往双塔](evidence/deploy.png)

## 打开与分发

完整解压后，用桌面 Chrome 打开 [reference/index.html](reference/index.html)。脚本和样式使用相对路径，保留同目录中的四个配套文件。无需服务器、编译、联网或登录。首屏右上角的问号可随时查看操作说明。

| 用途 | 文件 |
| --- | --- |
| 给解题者 | 只分发 [brief/README.md](brief/README.md) 与 [starter/](starter/)。双击 starter/index.html 检查场景和输入采集，核心逻辑由解题者补齐。 |
| 对照成品 | [reference/](reference/) 包含可独立运行的原生 Canvas 2D 成品。 |
| 自动验收 | [tests/](tests/) 含九份指令记录、Node 规则测试、逐步状态导出与可选的浏览器复测脚本。 |
| 独立试玩 | [操作与评分](review/playtest.md) 提供第二条验收路径。[需求矩阵](review/matrix.md) 对照每项输入、预期和证据。 |
| 溯源 | [开发与复测](review/history.md)、[来源清单](SOURCES.md) 和 [许可](LICENSE)。 |

## 第一次行动

1. 暂停状态下按 **1、A、2、B**。地图会出现两条路线。触屏可点松鸦和北塔，再点赤狐和南塔。
2. 按空格或点“开始行动”。保持两辆车在塔上连续 3 秒。只亮一座时车队仍然等待。两塔都会在第 57 步亮起。
3. 塔全部上线后按 **3、F**，或点“双车编队”和“跟随车队”。两台车会自动接近运输队。白线是车队的预定路线，红色斜纹表示高损伤区域，圆圈显示掩护半径。暴雪从西向东，三角警告格封路后变成红叉。
4. 让运输队到达东哨。战报里选“行动回放”，用左右键或滑块检查位置、驻留、护送和耐久。按 Esc 回到战报，按 R 重开。

任意时刻按空格暂停或恢复。点车选中，点格派遣。按住 Shift 或打开“追加路径”加入更多路点，X 停车。方向键移动地图光标，回车确认。切换到后台时自动暂停。回放只保留本局，重新部署前可先检查战报。

## 复现

实测环境为 Windows 11 x64（内核 10.0.26300），Chrome 159.0.8154.113，Node.js v24.24.0。以下命令均在仓库根目录执行。Node 测试只用内置模块，不安装 npm 包。

```sh
node --version
node --test tests/replay.test.cjs
node tests/inspect.cjs relay 60 61 181
node tests/inspect.cjs interrupt 60 61 181
node tests/inspect.cjs convoy 57 145 285
```

第一项测试命令执行 11 项断言组，预期全部通过、零失败且退出码为 0。inspect 读取 [orders.json](tests/orders.json)，每行输出一个 JSON 状态。省略步号则从 0 逐步输出到终局。指令在指定步结束后、下一步开始前输入。试验记录见 [Node 日志](evidence/node.txt) 和 [双塔边界输出](evidence/relay.txt)。

| 指令记录 | 关键选择 | 固定结果 |
| --- | --- | --- |
| convoy | 0 步分别派车，58 步双车跟随 | 第 285 步抵达，剩 92 |
| advance | 58 步赤狐跟随，松鸦预置到 (13,4) | 第 285 步抵达，剩 60 |
| withdraw | 跟随后在第 120 步双车撤回西端 | 第 207 步损毁 |
| idle | 无指令，恢复计时 | 第 750 步超时 |
| relay / interrupt | 第 4 步派赤狐，分别完成和提前撤离 | 第 181 步发车次数分别为 1、0 |
| ridge / snowfall / cutoff | 狭口、路线封锁、目标封锁 | 对应 T02、T04，关注局部行为 |

独立浏览器验证可直接照 [试玩表](review/playtest.md) 操作。若需自动复跑网页测试，另备 Python 3.10.11、Playwright 1.65.3 和已安装的桌面 Chrome，在 Windows 运行 `py -3.10 -u tests/browser.py`。加 `--capture` 将覆盖 evidence 下同名截图。该辅助脚本本身不下载任何软件。网页测试使用真实计时与模拟触屏，按键和点击送达步号可略有差异。精确数值以固定指令记录为准。

通过要求为自动断言全部通过，独立试玩所有必测项均得 1 分，矩阵映射、文件和授权完整。
