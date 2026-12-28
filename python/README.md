# 用 Python 做随书练习

只需带 SQLite 的 Python 3.11～3.14。解压整个 Lab，在能同时看到 `python`、`examples` 和 `shared` 的目录里运行。Windows 的 PowerShell 可以把下文的 `python3` 换成 `py -3 -X utf8`。不用装 Node.js，也不用 pip。

```sh
python3 python/lab.py desk
python3 python/lab.py demo
python3 python/lab.py serve
```

第一行生成第 1 章的报告。第二行运行研究工作台。第三行打印本机地址，在浏览器里点一条出处，读完按 Ctrl+C 停服务。三步都不需要网络或 Key。

两份手册共用 [shared/manuals.json](../shared/manuals.json)。旧版叫 `manual-a-v1`，新版叫 `manual-b-v2`。两本的第 1～4 页依次讲保存、导出、离线和上限。翻到 B 第 2 页，看原文里有没有“不含操作历史”。

## 从保存请求查到报告原文

第 1 章跑完 `desk` 后，终端会打印报告和日志的路径。书里 JavaScript 文档台的 `.runs/demo/` 对应 Python 的 `.runs/python-desk/`。下面三步都用这次运行留下的文件，脚本代替模型提出请求。

1. **第 3.2 节**　在 `run.jsonl` 搜“不包含操作历史”。三行依次是脚本请求保存（`model_returned`）、宿主派发请求（`tool_dispatched`）、工具返回结果（`tool_returned`）。只看前两行，能确定文件已经写好了吗？检查第三行的 `receipt.status` 和 `receipt.publication.attachment.path`，再打开文件核对。
2. **第 5 章**　搜 `read-b`，对照派发的 `call.args.page` 与回执的 `receipt.source.page`。读一下 `receipt.text`，看它写了哪些导出格式。
3. **第 20.7 节和表 20-1**　打开报告旁的 `publication.json`，复制第二条引用的 `source.id`。回到日志，在 `tool_returned` 里找出 `receipt.source.id` 相同的所有记录。用其中的 `callId`（这里是 `read-b`）倒查 `model_returned` 的 `response.calls`，再看第一行的运行编号和授权文档。试着解释，为什么只凭第 2 页这个页码分不清两份手册？

如果你用旧版 Lab 做过实验，搜正文可能只找到一行。重跑会沿用已有结果。用 `python3 python/lab.py desk --state .runs/desk-new` 在新目录做一次，以上三步都看新目录，原记录可以保留。

## 按章动手

表中每个命令都接在 **`python3 python/lab.py`** 后面。例如第 4 章运行 `python3 python/lab.py stream`。同一格里的命令分开运行。第 3 章的手写循环是独立文件。

| 章 | 命令 | 从哪里看结果 |
| --- | --- | --- |
| 1～2 | `desk` | 打开 `.runs/python-desk/artifacts/save-report/report.md`。在 [desk.py](desk.py) 搜 `BODY`，看脚本有没有读问题。 |
| 3.2 | `desk` | [查保存请求和回执](#从保存请求查到报告原文)。 |
| 3.4 | 单独运行 `python3 python/mini_loop.py` | 在 [mini_loop.py](mini_loop.py) 改 `order = [1, 3, 2]`。把 `max_calls` 从 3 改成 4，比较实际读了几页。 |
| 4 | `stream` | [gateway.py](gateway.py) 按 index 拼回两次读页请求。 |
| 5 | `parameters`、`desk` | 两次通过、三次拒绝。在 `.runs/python-desk/run.jsonl` 搜 read-b，对照参数和回执。 |
| 6 | `mcp` | [mcp_pages.py](mcp_pages.py) 启动子进程，按 stdio 协议发现并调用工具，比较第 99 页和第 0 页。只实现本章需要的协议子集。 |
| 7 | `skill`、`skill --with-save`、`snapshots` | 观察 hostReady，再对照 JSON 和 CSV。可用 `snapshots --csv 文件路径` 试缺行。 |
| 8 | `hooks`、`demo` | 日志出错后能否取回原文？在 [workbench.py](workbench.py) 搜 delegate，看两路读取怎么分配权限。 |
| 9 | `batches 3000`、`batches 800` | 上限的涨幅相同，省下的操作次数相同吗？ |
| 10～11 | `context`、`search PDF`、`vectors` | 比较预览和原文。用随书 BGE-M3 向量计算排名，留意“自动同步”的第一条。 |
| 12 | `context`、`inspect` | 用摘要里的 sourceId 回读。看 [workbench.py](workbench.py) 的 view 怎样缩短旧回执。 |
| 13 | `memory` | 对照写入、更正、忘记后的版本和正文。 |
| 14 | `mixed` | 对照两版的原文，找出报告里缺依据的半句。 |
| 15 | `demo`、`serve`、`batches --csv limits.csv` | 先生成报告，再打开阅读页。下载 `limits.csv` 到 Lab 根目录，回到终端按 Ctrl+C 停止服务，再运行第三条命令。 |
| 16 | `clarify` | 在 [lessons.py](lessons.py) 的第二次 receive 前改回复内容，观察重复、冲突和是否采用。 |
| 17 | `demo --state .runs/break1 --interrupt-after-save` | 模拟中断，退出码 75。用下方命令继续。 |
| 18 | `budget` | 最后一步保存有没有额度？在 lessons.py 把 tool_limit 改成 3 再试。 |
| 19 | `permission` | A 里要求打开 C。检查 opened，确认只有 A 被读过。 |
| 20.7～20.8 | `desk` | [从第二条引用倒查读页请求](#从保存请求查到报告原文)。 |
| 20（工作台） | `observe`、`inspect` | 对照请求次数、工具事件、剩余额度和报告。用量未知时保留 null。 |
| 21 | `evaluate`、`records`、`report`、`batch` | 依次查工作台交付、八次历史运行、文档台报告的两种误判、六道题的分母。 |
| 22 | `demo`、`dossier` | 从 [delivery.py](delivery.py) 的 dossier 追到读页结果，再从正文核对增量。 |
| 23 | `mini --init` | 生成读书会通知。实际对话见下文。 |
| 附录 C | `evidence`、`mixed`、`wrong --state .runs/error1`、`dossier --state .runs/error1` | 前两项各建新目录。后两项共用一个新目录，看交付通过 10/10 时哪一个数仍算错了。 |

第 15 章可以直接从 `demo` 开始。第 1 章的 `desk` 只生成文档台的报告，阅读页要用研究工作台的报告。即使跳过第 9 章，Lab 根目录也有 [batches.py](../batches.py)。Windows 上下载好 `limits.csv` 后，在根目录运行 `py -3 batches.py` 即可复算。看到旧版要导出 3 次、新版只要 1 次，再对照报告里的说法。

## 保存、恢复和移交

文档台生成文件，工作台在 `.runs/python-workbench/python.sqlite` 保存运行记录和附件。两条语言路线各自保存运行状态。第 15 章的移交练习用第 1 章文档台的报告。下面的 `export` 默认读取 `.runs/python-desk/`，如果你换过目录，在导出命令末尾加上 `--state .runs/desk-new`。工作台的网页下载另做核对。以下两行分开运行，把 HASH 换成第一行输出的 manifestSha256。目标目录须不存在。

```sh
python3 python/lab.py export .runs/to-reader
python3 python/lab.py verify .runs/to-reader HASH
```

核验通过后，打开 `report.md`，对照 `citations.json` 的第 2 条原文，自己判断报告有没有读错。用单独保管的摘要核验 `manifest.json` 和两份文件，只能确认内容有没有变。

做完第 17 章的中断实验，接着运行下面两行。Python 的模拟中断会在退出时释放租约，可以直接恢复。若强行终止进程，等 11 秒再试。核对 revision 仍是 1。

```sh
python3 python/lab.py resume --state .runs/break1
python3 python/lab.py dossier --state .runs/break1
```

后台运行用 `background --state .runs/bg1`，随后用 `inspect --state .runs/bg1` 查看进度。用 `cancel --state .runs/bg1` 取消仍在执行的任务。已完成的报告会保留。取消会阻止继续写入，已经发出的网络请求仍可能计费。想重做一次就换一个新的状态目录。

## 可选的模型实验

- 第 11 章若已在本机安装并启动 Ollama，先运行 `ollama pull bge-m3`。下载模型需要联网。再运行 `python3 python/lab.py generate PDF 没网能改吗 自动同步` 和 `python3 python/lab.py vectors --local`。只更新本机的 vectors.local.json。
- 第 4 章工作台接受支持流式工具调用的 Chat Completions 服务。设置 `HARNESS_BASE_URL`、`HARNESS_MODEL` 和服务需要的 `HARNESS_API_KEY` 后，运行 `python3 python/lab.py demo --live --state .runs/online1`。恢复要同时传 `resume --live --state .runs/online1`。请求和结果取决于实际服务。
- 第 23 章在自己的终端运行 `python3 python/lab.py mini`。默认用 DeepSeek，核对域名后输入 Key。自定义服务设置 `MY_AGENT_BASE_URL`、`MY_AGENT_MODEL` 和该服务的 `MY_AGENT_API_KEY`。远程调用可能收费，要求、文件名、对话和读取的内容会发给服务。只用有权分享的资料。问“要带书吗”，修改 `my-agent/资料/读书会通知.md` 后输入 `/刷新` 清空对话，再问一次。只有输入“保存”才会写草稿，输入 `/退出` 结束。加工具时改 [mini_agent.py](mini_agent.py) 的 TOOLS 和 execute，在 [test_lab.py](test_lab.py) 里补测试。参见[六层分工与 Python 接入示例](../examples/my-agent/README.md#layers)。

## 自测

`python3 -m unittest discover -s python -v` 用临时目录和本机 HTTP 服务检查练习，不会读取你的 Key 或调用在线模型。想核对两种语言的实现，可以另外装好 Node 和第 6 章的 SDK 依赖，运行 `python3 test/parity.py`。
