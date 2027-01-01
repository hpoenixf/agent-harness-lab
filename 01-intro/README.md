# 第一卷 · 从零构建 Agent Harness：从模型调用到可信交付

[Lab 首页](../README.md) · [逐章练习](#book-labs) · [查运行结果](#map) · [源码导读](#code) · [Python 路线](../python/README.md#按章动手) · [Mini Agent](../examples/my-agent/README.md)

所有命令从仓库根目录执行。看到 `mini-loop.mjs`、`shared/` 和 `examples/` 就找对了地方。已经按书下载过第一卷的读者可以继续用原来的路径。

| 你想做什么 | 在根目录运行 |
| --- | --- |
| 读两份文档，生成第一份报告 | `node examples/document-desk/src/demo.mjs` |
| 跟着工具调用走一轮 | `node mini-loop.mjs` |
| 用 Python 做同一个文档实验 | `python3 python/lab.py desk` |
| 先检查自己的 Mini Agent，免密钥 | `npm run test:my-agent` |

想自己写出刚才那份报告，去[第二卷](../02-practice/README.md)。两卷共用文档，学员的程序和运行结果分开保存。早期书稿引用的代码快照为 [7c01f4f](https://github.com/hpoenixf/agent-harness-lab/tree/7c01f4fd727fab3dd7523971911b5142650c6704)。要在 Python 里复现第 3.2 节的三条记录，请用当前目录中的新版练习，见[保存实验](../python/README.md#从保存请求查到报告原文)。

<a id="book-labs"></a>

## JavaScript 逐章练习

[工作台源码导读](#code) · [Python 命令表](../python/README.md#按章动手) · [手册原文](../shared/manuals.json) · [返回选书](../README.md)

下表按 23 章版列出常用入口。手中版本章号有变化时，按题目找。从仓库根目录运行，使用 Node.js 22.13+ 的 22.x、24.x 或 26.x。

如果手中的第一卷有 24 章，可直接跳到[第 12 章检索](#search)、[第 13 章回执配对](#receipts)、[第 21 章运行记录](#map)或[第 24 章六层分工](../examples/my-agent/README.md#layers)。

| 章节与题目 | 运行或打开 | 核对结果 |
| --- | --- | --- |
| 1–2、3.2 · 第一份报告 | `node examples/document-desk/src/demo.mjs` | 打开 [文档台](../examples/document-desk/README.md) 的报告，从第二条引用倒查 `read-b`。 |
| 3.4 · 最小循环 | `node mini-loop.mjs` | 把 `order` 改为 `[1, 3, 2]`，再把 `maxCalls` 从 3 改到 4。哪一次读到了第 2 页？ |
| 4–6 · 参数、工具和 MCP | [模型收到的参数](#code) · [安装与运行 MCP](#mcp) | 对照缺页码、页码为零和未获授权的文档。 |
| 7–8 · Skill、Hook 与协作 | [方法卡与数据快照](../examples/research-workbench/lessons/skill-and-snapshots/README.md) · [扩展测试](../examples/research-workbench/test/extensions.test.mjs) | 方法卡建议的工具，当前工作台都能用吗？ |
| 9、15 · 导出与计算 | 从[工作台](#map)下载 `limits.csv` 到根目录，运行 `node examples/replay-lab/batches.mjs limits.csv` 或 `python3 batches.py` | 比较每次上限的涨幅和搬完 3,000 条笔记省下的次数。 |
| 10–11 · 上下文与 RAG | [检索实验](#search) · [上下文实现](../examples/research-workbench/src/context.mjs) | 候选页里有答案，模型实际看见了吗？ |
| 12–13 · 压缩与记忆 | [回执配对](#receipts) · [记忆测试](../examples/research-workbench/test/context-memory.test.mjs) | 更正或忘记偏好后，新任务还能读到旧说法吗？ |
| 14–15 · 引用与移交 | [错页实验](../docs/start/README.md) · [换台机器核验](../examples/replay-lab/README.md#把报告带到另一台机器) | 从文档台导出原件，独立核对第二条引用。 |
| 16–19 · 追问、恢复、预算与权限 | [分章操作](../python/README.md#按章动手) · [工作台恢复](../examples/research-workbench/README.md) · [共享预算测试](../examples/research-workbench/test/subagents.test.mjs) | 哪一步在等人？恢复后谁还能用剩下的额度？ |
| 20–21 · 观测与评测 | [查两套记录](#map) · `node examples/replay-lab/records.mjs` | 对照第二批八份记录，分开看模型请求、工具调用和交付结果。 |
| 22–23 · 六层与 Mini Agent | [六层对照](../examples/my-agent/README.md#layers) · [做自己的助手](../examples/my-agent/README.md) | 加一个工具，哪些代码可以原样保留？ |
| 附录 C · 故障复现 | `node check-evidence.mjs` 和 `node check-mixed.mjs` · [两份满分报告](../docs/research/README.md) | 先看两条错引，再看只错一条时能不能发现。 |

<a id="map"></a>

### 第一卷的示例和运行结果

**文档台**用来查一次调用。打开 `.runs/demo/artifacts/save-report/report.md` 和 `.runs/demo/run.jsonl`。搜“不包含操作历史”看保存过程，搜 `read-b` 把 `tool_dispatched` 的请求与 `tool_returned` 的原文配起来。[Python 查法](../python/README.md#从保存请求查到报告原文)使用 `.runs/python-desk/`。

**研究工作台**用来回读原页和下载附件。依次运行以下两行，打开第二行给出的本机地址，完成后按 Ctrl+C 停止服务。

```sh
node examples/research-workbench/src/cli.mjs demo
node examples/research-workbench/src/cli.mjs serve
```

默认用模拟模型和 `.runs/workbench/`。运行 `node examples/research-workbench/src/cli.mjs observe --state .runs/workbench`，找 `publish_report`。看完 `dispatched`，再查 `status` 才知道是否发布成功。[Python 工作台](../python/README.md)用 `.runs/python-workbench/`。

<a id="search"></a>

### 搜“没网能改吗”，哪一页排第一？

运行 `node vector-lab/search.mjs` 或 `python3 python/lab.py vectors`。两条路线都能离线使用随仓库提供的 BGE-M3 向量。对照“PDF”“没网能改吗”“自动同步”，看看哪些问题能从[原页](../shared/manuals.json)得到答案。

<details>
<summary>选做 · 换自己的问题生成向量</summary>

启动本机 Ollama，运行 `ollama pull bge-m3`。修改 [make-vectors.mjs](../vector-lab/make-vectors.mjs) 里的 `questions`，运行 `node vector-lab/make-vectors.mjs` 和 `node vector-lab/search.mjs --local`。新结果保存在 `vectors.local.json`，原样本仍可使用。

</details>

<a id="mcp"></a>

### 第 5、6 章的只读 MCP 实验

首次安装依赖需要联网。依次运行下面三行，先检查五组参数，再看客户端发现、调用和关闭工具的过程。[协议与预期输出](../examples/read-page-mcp/README.md)

```sh
npm --prefix examples/read-page-mcp ci --ignore-scripts --no-audit --no-fund
node examples/read-page-mcp/check-page.mjs
node examples/read-page-mcp/client.mjs
```

<a id="code"></a>

## 读研究工作台的代码

第 11 章的 [fixtures/manuals.mjs](../examples/research-workbench/fixtures/manuals.mjs) 直接导出 [shared/manuals.mjs](../shared/manuals.mjs) 加载的两份手册。要核对第 7、11、14 章说的是不是同一页，打开 [shared/manuals.json](../shared/manuals.json)，按文档编号找对应的页。

### 4.2　模型怎么知道页码必填？

[工作台](../examples/research-workbench/src/workbench.mjs)注册 `read_page` 时给出下面的 `inputSchema`。[网关](../examples/research-workbench/src/gateway.mjs)把这整个对象放进 `function.parameters`。

```json
{
  "type": "object",
  "properties": {
    "documentId": { "type": "string", "minLength": 1 },
    "page": { "type": "integer", "minimum": 1 }
  },
  "required": ["documentId", "page"],
  "additionalProperties": false
}
```

没填页码，看 `required`。填了 0，看 `minimum`。传了一个从未授权的文档编号，哪怕它是非空字符串，也得由宿主另查权限。

<a id="receipts"></a>

### 12.1～12.4　少一份回执会怎样？

打开 [context.mjs](../examples/research-workbench/src/context.mjs)，假设模型一次请求读 A 和 B，只有 A 的回执到了。

- `groupsIn(messages)` 按调用编号配对，这一组的 `complete` 为 `false`。`summarizeSettledTurns({ messages, summarize, id, basis })` 返回 `null`，不会调用摘要模型。B 返回明确的拒绝也算有了结果，但不能说读过 B。
- 回执齐了，要把旧消息里的正文换成编号，`buildContext` 会用 `await sources.get(sourceId)` 回读。原文对不上，或替换后没变短，就保留正文。返回值里的 `fits` 只看消息和记忆是否放得下。即使为 `false`，最近一组调用和结果也会一起保留。
- 真要请求模型写摘要，[工作台](../examples/research-workbench/src/workbench.mjs)的 `requestModel` 会从本次任务的模型请求额度里扣一次。第 18.4 节的 [SharedBudget](../examples/research-workbench/src/subagents.mjs) 就是这个共用计数器。

运行 `node --test examples/research-workbench/test/context-memory.test.mjs`。在[测试文件](../examples/research-workbench/test/context-memory.test.mjs)里搜 `an unsettled group` 看缺回执的例子，搜 `the most recent multi-call` 看 `maxChars` 设为 50 时保留了什么。
