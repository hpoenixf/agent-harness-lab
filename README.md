# Agent Harness Lab

Agent Harness Lab 专注于 **Agent 核心机制的前沿实验、工程教学与《从零构建 Agent Harness》系列配套代码**。

一条更正明明已经被工具读到，为什么最后的回答还在引用旧页？在这里，你可以从两版合成手册出发，跟踪每一步工具调用，替换上下文策略，再用同一份证据复查答案。

## 选一本书

小说《从前端老兵到 Agent 工程师》的[投研助手离线示例](examples/journey/先读我.md)对应六篇 36 章。第一次接触工具调用，可在 `examples/journey` 运行 `node first-steps.ts`，跟读一张调用单。基础检查请在 `examples/journey` 用 Node.js 24 运行 `node checks.ts`（也可用 Python 3.11+ 运行 `python3 checks.py`），重现“黄金周”误判等 12 项检查。第 31 章用 `node mcp-access.ts` 对照工具清单、授权范围和服务端查价记录。另有六个基础练习，分别查持仓授权、工具分组、工具选择回归、提醒写入、跨天触发和记忆迁移与复测。用 `node feedback-checks.ts` 核对哪些偏好进了请求，哪些对照只换了模型。用 `node route-regression.ts` 对照查收盘价和解释收盘价。用 `node tool-groups.ts` 对照同一件工具换组前后的请求。用 `node answer-checks.ts` 检查回答和后续动作，用 `node paired-time.ts` 离线复算附录六的两种耗时。

| 书 | 你会做什么 | 第一条命令 |
| --- | --- | --- |
| [第一卷 · 从模型调用到可信交付](01-intro/README.md) | 跑一次文档比较，核对来源，做自己的 Mini Agent | `node examples/document-desk/src/demo.mjs` |
| [第二卷 · 实作篇](02-practice/README.md) | 从空文件写研究助手，按章验收自己的代码，完成剧团项目 | `npm run setup` |

从完整仓库的根目录运行。第二卷使用 Node.js 24.2+ 的 24.x 或 26.x。先用 `npm run lab -- 01` 领取题目，写完运行 `npm run check -- 01`。已有的第一卷命令和文件路径都保留。

## 第一卷，选一门语言

下载并解压仓库，在能看到 `shared`、`python` 和 `examples` 的目录里运行第一条命令。

| 路线 | 生成第一份报告 | 下一步 |
| --- | --- | --- |
| JavaScript · Node.js 22.13+、24 或 26 LTS | `node examples/document-desk/src/demo.mjs` | [随书脚本](#book-labs) |
| Python 3.11～3.14 · 标准库 | `python3 python/lab.py desk` | [第 1～23 章和附录 C 的命令](python/README.md) |

任选一条就能从文档比较做到 Mini Agent。两条路线共用[同一份手册](shared/manuals.json)，旧版 `manual-a-v1` 和新版 `manual-b-v2` 都按保存、导出、离线、上限排成四页。文档台、工作台和 MCP 的页码也一样。

## 从哪里开始

- **做自己的 Mini Agent**：用 Codex、DeepSeek Harness（dsh）或你常用的研发 Agent 打开 Lab，复制[这段提示词](examples/my-agent/README.md#start)。在自己的终端运行 `npm run my-agent`，按提示粘贴 Key，就能用自己的资料提问、保存草稿。默认请求 DeepSeek，按用量计费。准备和测试都不需要 Key。

- **跟书练习**：先跑最小文档比较，再到研究工作台查看执行记录。[按章节找脚本](#book-labs) · [第 4、13 章的参数与回执](01-intro/README.md#code) · [第 24 章的六层分工](examples/my-agent/README.md#layers)。下载一次仓库就能做完各章练习，第 24 章也在同一个根目录运行。
- **课堂演示**：在离线回放中故意改错一页出处，让学生解释为什么报告能下载，引用却不成立。
- **研究机制**：从文末的研究问题选一个，保持输入和预算一致，每次只改变一个因素。保留失败样例和适用边界。

JavaScript 版需要内置 SQLite 免参数可用的正式版 Node.js（22.x 从 22.13 起，23.x 从 23.4 起，或 24 及以上）。仓库 `.node-version` 固定为 **26.11.1**，用于复现和回归；使用 fnm 可运行 `fnm install`、`fnm use`。

<a id="map"></a>

### 第一卷的示例和运行结果

| 示例目录 | 做什么 | 在哪里核对 |
| --- | --- | --- |
| [examples/document-desk](examples/document-desk/) | 文档台生成第一份报告 | `.runs/demo/run.jsonl` 查调用，`.runs/demo/artifacts/save-report/` 查报告和引用 |
| [examples/research-workbench](examples/research-workbench/) | 研究工作台发布报告，提供网页和附件 | 默认读写 `.runs/workbench/`，指定了 `--state` 就用指定目录 |
| [examples/read-page-mcp](examples/read-page-mcp/) | 客户端通过 stdio 调用只读工具，需先装依赖 | 终端看工具名和原文，不生成报告 |
| [examples/replay-lab](examples/replay-lab/) | 给旧答案评分，或导出报告换台电脑核验 | 评分看终端，导出看命令指定的目录，示例用 `.runs/reader-export/` |
| [examples/my-agent](examples/my-agent/) | 在终端问自己的资料，确认后保存草稿 | 仓库根目录下的 `my-agent/资料/` 和 `my-agent/草稿/`，与示例源码分开 |

配套练习[方法卡与两份数据快照](examples/research-workbench/lessons/skill-and-snapshots/)也放在研究工作台里，可以用来区分方法卡的建议和宿主的授权。

**第 21 章用到两套记录。** 20.1 开头和 20.7 查文档台的 `read-b`。`tool_dispatched` 记下准备交给工具的请求，读到了什么要看同一编号的 `tool_returned`。从代码 20-2 到 20.6 用研究工作台。看 `observe` 里 `publish_report` 的结果，`dispatched: true` 说明调用了工具，发布是否成功还要看 `status`。

[Python 路线](python/README.md)的文档台和工作台分别用 `.runs/python-desk/` 和 `.runs/python-workbench/`。两种语言的 Mini Agent 共用 `my-agent/`。

先运行最小示例，结果保存在 `.runs/demo/artifacts/save-report/report.md`：

```bash
node examples/document-desk/src/demo.mjs
```

再运行完整研究示例，打开页面看出处和附件：

```bash
node examples/research-workbench/src/cli.mjs demo
node examples/research-workbench/src/cli.mjs serve
```

打开第二条命令显示的本机地址，可以回读原页、下载报告和数据图表。看完回到终端按 Ctrl+C 停止阅读服务。默认使用模拟网关，断网也能演示；单人本机使用不需要云数据库或登录。也可配置自己的Key，或接入本机无Key模型，见示例说明。

<a id="book-labs"></a>

## 《从零构建 Agent Harness：从模型调用到可信交付》随书练习

在 GitHub 选择 **Code → Download ZIP**，解压后进入能看到 `mini-loop.mjs` 的目录。下列命令都在这一层运行。只装了 Python 的读者直接看 [Python 练习表](python/README.md)。

| 章节 | 在终端运行 | 观察什么 |
| --- | --- | --- |
| 3.2、5、20.7 | `node examples/document-desk/src/demo.mjs` | 在 `.runs/demo/run.jsonl` 里搜“不包含操作历史”，再从第二条引用倒查 `read-b`。[Python 查法](python/README.md#从保存请求查到报告原文) |
| 3.4 | `node mini-loop.mjs` | 将 `order` 改成 `[1, 3, 2]`，第三次请求读页时会停下。把 `maxCalls` 改成 4，再看第 2 页的原文。 |
| 5、6 | `node examples/read-page-mcp/check-page.mjs` | 先按下方命令安装依赖。看五组参数里哪些能通过校验。 |
| 9、15 | `node examples/replay-lab/batches.mjs limits.csv` 或 `python3 batches.py`（Windows 可用 `py -3 batches.py`） | 把下载的 `limits.csv` 放在 Lab 根目录，比较上限增长与操作次数减少的百分比。 |
| 11.10 | `node vector-lab/search.mjs` | 比较关键词与向量查到的页码。仓库带有 BGE-M3 生成的七条向量，可以离线算排名。 |
| 15 | [导出与核验](examples/replay-lab/README.md#把报告带到另一台机器) | 先按链接页首的命令生成文档台报告。把正文、引用和清单一起带走，再独立核对第二条引用。 |
| 附录 C | `node check-evidence.mjs` 和 `node check-mixed.mjs` | 分别让两条、一条引用指错页，对照正文和原文。 |
| 21 | `node examples/replay-lab/records.mjs` | 对照第二批八份记录。另见[评分回放](examples/replay-lab/)。 |
| 23 | `npm run my-agent -- --init` 和 `npm run test:my-agent` | 在本机初始化并测试，不用 Key。实际对话见 [Mini Agent](examples/my-agent/README.md)。 |

第 5、6 章首次安装依赖需要联网。第 6 章还可以接着运行只读 MCP 客户端。

```bash
npm --prefix examples/read-page-mcp ci --ignore-scripts --no-audit --no-fund
node examples/read-page-mcp/check-page.mjs
node examples/read-page-mcp/client.mjs
```

第 12 章想换个问题，可以选做向量生成。启动本机 Ollama，运行 `ollama pull bge-m3`。在 `vector-lab/make-vectors.mjs` 里改 `questions`，运行 `node vector-lab/make-vectors.mjs`，再运行 `node vector-lab/search.mjs --local`。新生成的文件是 `vectors.local.json`，原样本保留。

附录 C 还有一个实验。下面两份报告都能下载，但其中一份把增量写成了 5000 条。请在同一个 Bash 窗口里运行。

```bash
base=$(mktemp -d)
node examples/research-workbench/src/cli.mjs demo --state "$base/normal"
node wrong-report.mjs "$base/wrong"
node read-dossier.mjs "$base/normal"
node read-dossier.mjs "$base/wrong"
```

两次的 `delivery` 都应为 `10/10`。看 `delta` 里的 `expected` 和 `written`，哪次对不上？

## 自动检查

```bash
node --test test/*.test.mjs examples/document-desk/test/*.test.mjs examples/research-workbench/test/*.test.mjs
```

Node 版本范围检查：

```bash
node --test test/node-version.test.mjs
```

用 Docker 固定版本复现研究工作台的离线演示：

```bash
docker build -t agent-harness-lab .
docker run --rm agent-harness-lab
```

`Dockerfile` 使用官方 `node:26.11.1-bookworm-slim` 镜像。根目录 [LICENSE](LICENSE) 仅许可本仓库自身代码和教学资料；MCP 示例的锁定依赖许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。独立书稿不在本仓库许可范围内。

这些是可修改的教学实现，存储、协议和界面的适用范围见各示例说明。仓库只维护独立代码、合成数据与运行说明。

真实模型练习与记录：使用[四题运行入口](docs/live-evaluation.md)接入自己已获准的兼容服务；[2026-10-25 两模型运行记录](docs/live-runs/2026-10-25/README.md)同时保留交付结果与辅助核对发现的内容缺陷。

## 维护范围与节奏

本仓库低频迭代。书稿定版、读者无法复现示例、实验形成可复核结论时集中更新。安全和关键兼容性问题及时修复。书中引用的命令、路径和输出尽量保持稳定；需要破坏性变更时，保留旧版复现入口并说明差异。

这里不承接业务功能。真实数据接入、金融分析、账户体系、生产部署和客户工作流由各自的产品仓库维护。工作台、报告和快照只用于演示机制。新增示例应能说明它教会读者什么，或检验了哪个可以被推翻的假设。

## 研究路线图

按研究问题推进，不设月度发版目标。以下实验复用研究工作台的两版合成文档，独立于入门示例。进度与验收记录见各任务。

1. [上下文选择实验](https://github.com/hpoenixf/agent-harness-lab/issues/3)先用三道题比较完整历史、滑窗与结构化状态，观察更正信息在哪一步丢失。记录每次筛选留下的原文页和消耗的预算，根据首轮失败样例决定是否扩展到六种策略。
2. [规划与重规划实验](https://github.com/hpoenixf/agent-harness-lab/issues/4)固定上下文策略，再让工具返回缺页或超时。比较固定流程、逐步决策和预先规划，检查额外一次重规划是否值得。

每组实验都要提供离线复现命令、预期差异和失败例。脚本回放只能核验控制流，真实模型表现需单独验证。
