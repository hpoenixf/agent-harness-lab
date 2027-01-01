# 第一次来，先找出一条错引

**三份报告都说新版支持导出 PDF，其中一份却拿自动保存的说明当依据。你能找出它吗？**

在 [Lab 首页](../../README.md) 点 **Code → Download ZIP**，解压整个仓库。在能同时看到 `examples/`、`python/` 和 `shared/` 的目录打开终端。任选一行运行，使用本地合成资料，无需安装依赖或提供 API Key。

| 已有环境 | 运行一次 |
| --- | --- |
| Node.js 22.13+ 的 22.x、24.x 或 26.x | `node check-mixed.mjs` |
| Python 3.11–3.14，含 SQLite | `python3 python/lab.py mixed`（Windows 可用 `py -3 -X utf8 python/lab.py mixed`） |

先看每份报告引用的两页原文。旧版和新版都得有导出说明，才能判断哪种格式是新增的。

<details>
<summary>看答案 · 为什么两次读页都成功，结论还缺依据？</summary>

三轮页码依次为 `[2, 2]`、`[2, 1]`、`[2, 2]`。第二轮读到新版第 1 页“编辑后自动保存”。工具读对了指定的页，选页的人挑错了。把新版换回第 2 页，才有证据说新版多了 PDF。可以直接翻[两版手册](../../shared/manuals.json)核对。

</details>

想跟书做实验，直接看[第一卷逐章表](../../01-intro/README.md#book-labs)或 [Python 命令表](../../python/README.md#按章动手)。

接下来可以[跟着一次工具调用走](../../mini-loop.mjs)，或[从空文件写出第一份报告](../../02-practice/README.md#先跑第一行)。第二卷用 Node.js 24.2+ 的 24.x 或 26.x，首次运行 `npm run setup`，再运行 `npm run lab -- 01`。

[返回 Lab 首页](../../README.md)
