# 第二卷参考程序

本页命令从 `02-practice/studio` 运行。验证自己的作业请回到仓库根目录，用 [npm run check](../README.md)。

```sh
node check-runtime.mjs
node check-chapter.mjs 04
node walk/04.mjs
```

第二条运行书中的配套测试。第三条故意让新版先返回。把第一行的三组数组从左往右读，分别看谁先领任务、谁先交卷、交给主程序时谁在前。

| 想看什么 | 在本目录运行 |
| --- | --- |
| 两种口语问法、选错工具和漏掉引文 | `node notes.mjs` |
| 把说明从第 5 页挪到第 6 页 | `node walk/02.mjs` |
| 两个进程同时抢任务 | `node walk/08.mjs` |
| 收到答复却丢了回信 | `node walk/10.mjs` |
| 换件后只让表格下载检查失败 | `node walk/11.mjs` |
| 索引与读取用了不同版本 | `node walk/bridge.mjs` |
| 重开报告与重新调查 | `node walk/12.mjs` |
| 模型又建议原定开场时刻 | `node --test theatre/replay.test.mjs` |

以上命令都能离线运行。首次检查可用 `node --test test/*.test.mjs theatre/*.test.mjs`。第 2 章与毕业设计用的是保存下来的请求和回信，实际重跑可能得到不同的答案。

## 按需准备的实验

- 第 3 章的 MCP 示例在 `examples/read-page-mcp` 中执行 `npm ci --ignore-scripts --no-audit --no-fund`，再运行 `node book-client.mjs`。
- 第 7 章先用浏览器手工试 `node 07.mjs`。自动检查需安装 Playwright 和 Chromium，然后执行 `node test-reader.cjs`。这套自动检查还用到第 12 章。
- 第 9 章的 `python3 pages.py` 需要 PyMuPDF。毕业设计有 JDK 17 或更新版时可试 `java theatre/Sweep.java 14:00 14:14 14:15`。
- 选择 `node notes.mjs --local` 时才请求本机 Ollama，需要事先下载 qwen3:1.7b。其余模型接口只在主动选择 `02.mjs --live`、`theatre/proposal.mjs --live` 或 `12.mjs new-id live` 时启用，使用 HARNESS_BASE_URL、HARNESS_MODEL 和 HARNESS_API_KEY。外部接口可能计费，勿提交密钥。

查工作台实现时，请到仓库根目录的 [examples/research-workbench/src](../../examples/research-workbench/src/)。本目录的接口文件保留书中导入路径，手册数据取自 [shared/manuals.json](../../shared/manuals.json)。
