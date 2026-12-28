# 第一卷 · 从零构建 Agent Harness：从模型调用到可信交付

所有命令从仓库根目录执行。看到 `mini-loop.mjs`、`shared/` 和 `examples/` 就找对了地方。已经按书下载过第一卷的读者可以继续用原来的路径。

| 你想做什么 | 在根目录运行 |
| --- | --- |
| 读两份文档，生成第一份报告 | `node examples/document-desk/src/demo.mjs` |
| 跟着工具调用走一轮 | `node mini-loop.mjs` |
| 用 Python 做同一个文档实验 | `python3 python/lab.py desk` |
| 先检查自己的 Mini Agent，免密钥 | `npm run test:my-agent` |

[示例目录与运行结果](../README.md#map) · [逐章命令](../README.md#book-labs) · [Python 路线](../python/README.md) · [Mini Agent](../examples/my-agent/README.md) · [两份练习文档](../shared/manuals.json)

想自己写出刚才那份报告，去[第二卷](../02-practice/README.md)。两卷共用文档，学员的程序和运行结果分开保存。早期书稿引用的代码快照为 [7c01f4f](https://github.com/hpoenixf/agent-harness-lab/tree/7c01f4fd727fab3dd7523971911b5142650c6704)。要在 Python 里复现第 3.2 节的三条记录，请用当前目录中的新版练习，见[保存实验](../python/README.md#从保存请求查到报告原文)。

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

### 12.1～12.4　少一份回执会怎样？

打开 [context.mjs](../examples/research-workbench/src/context.mjs)，假设模型一次请求读 A 和 B，只有 A 的回执到了。

- `groupsIn(messages)` 按调用编号配对，这一组的 `complete` 为 `false`。`summarizeSettledTurns({ messages, summarize, id, basis })` 返回 `null`，不会调用摘要模型。B 返回明确的拒绝也算有了结果，但不能说读过 B。
- 回执齐了，要把旧消息里的正文换成编号，`buildContext` 会用 `await sources.get(sourceId)` 回读。原文对不上，或替换后没变短，就保留正文。返回值里的 `fits` 只看消息和记忆是否放得下。即使为 `false`，最近一组调用和结果也会一起保留。
- 真要请求模型写摘要，[工作台](../examples/research-workbench/src/workbench.mjs)的 `requestModel` 会从本次任务的模型请求额度里扣一次。第 18.4 节的 [SharedBudget](../examples/research-workbench/src/subagents.mjs) 就是这个共用计数器。

运行 `node --test examples/research-workbench/test/context-memory.test.mjs`。在[测试文件](../examples/research-workbench/test/context-memory.test.mjs)里搜 `an unsettled group` 看缺回执的例子，搜 `the most recent multi-call` 看 `maxChars` 设为 50 时保留了什么。
