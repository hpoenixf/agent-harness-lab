# 第一卷 · 从零构建 Agent Harness：从模型调用到可信交付

所有命令从仓库根目录执行。看到 `mini-loop.mjs`、`shared/` 和 `examples/` 就找对了地方。已经按书下载过第一卷的读者可以继续用原来的路径。

| 你想做什么 | 在根目录运行 |
| --- | --- |
| 读两份文档，生成第一份报告 | `node examples/document-desk/src/demo.mjs` |
| 跟着工具调用走一轮 | `node mini-loop.mjs` |
| 用 Python 做同一个文档实验 | `python3 python/lab.py desk` |
| 先检查自己的 Mini Agent，免密钥 | `npm run test:my-agent` |

[逐章命令](../README.md#book-labs) · [Python 路线](../python/README.md) · [Mini Agent](../examples/my-agent/README.md) · [两份练习文档](../shared/manuals.json)

想自己写出刚才那份报告，去[第二卷](../02-practice/README.md)。两卷共用文档，学员的程序和运行结果分开保存。早期书稿引用的代码快照为 [7c01f4f](https://github.com/hpoenixf/agent-harness-lab/tree/7c01f4fd727fab3dd7523971911b5142650c6704)。要在 Python 里复现第 3.2 节的三条记录，请用当前目录中的新版练习，见[保存实验](../python/README.md#从保存请求查到报告原文)。
