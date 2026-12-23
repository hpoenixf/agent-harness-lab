# 用 Python 做随书练习

只需带 SQLite 的 Python 3.11～3.14。解压整个 Lab，在能同时看到 `python`、`examples` 和 `shared` 的目录里运行。Windows 的 PowerShell 可以把下文的 `python3` 换成 `py -3 -X utf8`。不用装 Node.js，也不用 pip。

```sh
python3 python/lab.py desk
python3 python/lab.py demo
python3 python/lab.py serve
```

第一行生成第 1 章的报告。第二行运行研究工作台。第三行打印本机地址，在浏览器里点一条出处，读完按 Ctrl+C 停服务。三步都不需要网络或 Key。

两份手册共用 [shared/manuals.json](../shared/manuals.json)。旧版叫 `manual-a-v1`，新版叫 `manual-b-v2`。两本的第 1～4 页依次讲保存、导出、离线和上限。翻到 B 第 2 页，看原文里有没有“不含操作历史”。

## 按章动手

表中每个命令都接在 **`python3 python/lab.py`** 后面。例如第 4 章运行 `python3 python/lab.py stream`。同一格里的命令分开运行。第 3 章的手写循环是独立文件。

| 章 | 命令 | 从哪里看结果 |
| --- | --- | --- |
| 1～2 | `desk` | 打开 `.runs/python-desk/artifacts/save-report/report.md`。在 [desk.py](desk.py) 搜 `BODY`，看脚本有没有读问题。 |
| 3 | 单独运行 `python3 python/mini_loop.py` | 在 [mini_loop.py](mini_loop.py) 改 `order = [1, 3, 2]`。把 `max_calls` 从 3 改成 4，比较实际读了几页。 |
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
| 15 | `serve`、`batches --csv limits.csv` | 下载 CSV，把文件放到 Lab 根目录再算。交付包见下文。 |
| 16 | `clarify` | 在 [lessons.py](lessons.py) 的第二次 receive 前改回复内容，观察重复、冲突和是否采用。 |
| 17 | `demo --state .runs/break1 --interrupt-after-save` | 模拟中断，退出码 75。用下方命令继续。 |
| 18 | `budget` | 最后一步保存有没有额度？在 lessons.py 把 tool_limit 改成 3 再试。 |
| 19 | `permission` | A 里要求打开 C。检查 opened，确认只有 A 被读过。 |
| 20 | `observe`、`inspect` | 对照请求次数、工具事件、剩余额度和报告。用量未知时保留 null。 |
| 21 | `evaluate`、`records`、`report`、`batch` | 依次查工作台交付、八次历史运行、文档台报告的两种误判、六道题的分母。 |
| 22 | `demo`、`dossier` | 从 [delivery.py](delivery.py) 的 dossier 追到读页结果，再从正文核对增量。 |
| 23 | `mini --init` | 生成读书会通知。实际对话见下文。 |
| 附录 C | `evidence`、`mixed`、`wrong --state .runs/error1`、`dossier --state .runs/error1` | 前两项各建新目录。后两项共用一个新目录，看交付通过 10/10 时哪一个数仍算错了。 |

## 保存、恢复和移交

文档台生成文件，工作台在 `.runs/python-workbench/python.sqlite` 保存运行记录和附件。两条语言路线各自保存运行状态。需要互换报告时，用第 15 章的三文件交付包。以下两行分开运行，把 HASH 换成第一行输出的 manifestSha256。目标目录须不存在。

```sh
python3 python/lab.py export .runs/to-reader
python3 python/lab.py verify .runs/to-reader HASH
```

做完第 17 章的中断实验，接着运行下面两行。Python 的模拟中断会在退出时释放租约，可以直接恢复。若强行终止进程，等 11 秒再试。核对 revision 仍是 1。

```sh
python3 python/lab.py resume --state .runs/break1
python3 python/lab.py dossier --state .runs/break1
```

后台运行用 `background --state .runs/bg1`，随后用 `inspect --state .runs/bg1` 查看进度。用 `cancel --state .runs/bg1` 取消仍在执行的任务。已完成的报告会保留。取消会阻止继续写入，已经发出的网络请求仍可能计费。想重做一次就换一个新的状态目录。

## 可选的模型实验

- 第 11 章若已在本机安装并启动 Ollama，先运行 `ollama pull bge-m3`。下载模型需要联网。再运行 `python3 python/lab.py generate PDF 没网能改吗 自动同步` 和 `python3 python/lab.py vectors --local`。只更新本机的 vectors.local.json。
- 第 4 章工作台接受支持流式工具调用的 Chat Completions 服务。设置 `HARNESS_BASE_URL`、`HARNESS_MODEL` 和服务需要的 `HARNESS_API_KEY` 后，运行 `python3 python/lab.py demo --live --state .runs/online1`。恢复要同时传 `resume --live --state .runs/online1`。请求和结果取决于实际服务。
- 第 23 章在自己的终端运行 `python3 python/lab.py mini`。默认用 DeepSeek，核对域名后输入 Key。自定义服务设置 `MY_AGENT_BASE_URL`、`MY_AGENT_MODEL` 和该服务的 `MY_AGENT_API_KEY`。远程调用可能收费，要求、文件名、对话和读取的内容会发给服务。只用有权分享的资料。问“要带书吗”，修改 `my-agent/资料/读书会通知.md` 后输入 `/刷新` 清空对话，再问一次。只有输入“保存”才会写草稿，输入 `/退出` 结束。加工具时改 [mini_agent.py](mini_agent.py) 的 TOOLS 和 execute，在 [test_lab.py](test_lab.py) 里补测试。

## 自测

`python3 -m unittest discover -s python -v` 用临时目录和本机 HTTP 服务检查练习，不会读取你的 Key 或调用在线模型。想核对两种语言的实现，可以另外装好 Node 和第 6 章的 SDK 依赖，运行 `python3 test/parity.py`。
