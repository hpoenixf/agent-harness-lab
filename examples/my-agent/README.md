# 让 Mini Agent 读自己的资料

朋友问“周末的读书会要自己带书吗？”你先用一份示例通知试试。等它能找到原话，再换成你自己的通知、活动安排或项目说明。

## 让研发 Agent 准备好项目

<a id="start"></a>

在 Codex 里打开 Lab 根目录，或者在 DeepSeek Harness（dsh）的 Web 界面点“选择工作区”，选中同一个目录。两种方式任选一种。把这段话发给你平时用来写代码的 Agent。

> 请把当前 Lab 里的 Mini Agent 准备好。先看 examples/my-agent/README.md，检查 Node.js 版本，已有 22.13 以上的 22.x、24 或 26 就直接用，优先用本机已有的版本管理器。运行 npm run my-agent -- --init 和 npm run test:my-agent。只用示例做离线检查，保留已有文件，不读个人资料和密钥，不调用模型 API。完成后告诉我在哪个目录启动、怎样提问。Key 由我在自己的终端输入。

脚本第一次启动会在 Lab 根目录创建 `my-agent/要求.md` 和 `my-agent/资料/读书会通知.md`。已有的同名文件会保留。只要 Node 已就绪，也可以跳过准备步骤直接启动。这个示例不需要安装第三方依赖。

## 亲手问一句

在 DeepSeek 开放平台（`platform.deepseek.com`）登录，查看 API 余额和“模型 & 价格”，需要时再充值。在“API keys”页面创建一个 Key，复制并妥善保存。给研发 Agent 用的账号和这次运行 Mini Agent 消耗的 API 额度要分开看。

在你自己的终端进入 Lab 根目录，运行下面这一行。

```sh
npm run my-agent
```

核对屏幕上显示的模型服务地址。默认是 `https://api.deepseek.com`，模型是 `deepseek-flash`。出现“请粘贴 API Key”时再粘贴，按回车。输入不会显示，程序不会把 Key 写进文件。若本机已设置 `DEEPSEEK_API_KEY`，程序会直接用它。

**不要把 Key 发到对话框里。** 提问会把问题、偏好、文件名、相关对话和工具读到的原文发给模型服务，可能多次计费。只放允许发送的内容。先用示例就够了。

> 周末的读书会要自己带书吗？

看到“已读取 · 读书会通知.md”后，对照通知里的“不用自己带”。如果只有回答，没有读取记录，追问“请打开读书会通知，引用原文再回答”。

把通知最后一句改成“请自带一本想分享的书。”保存后在 Mini Agent 里输入 `/刷新`，再问原来的问题。这次应该提醒你带书。再问“可以带朋友吗？”通知没有提到，不能凭空保证。

> 帮我写一句发到群里的提醒，存成本地草稿。

先看拟稿，输入“保存”才会新建文件，直接回车取消。按“已保存”后面的路径打开文件复核。它不会发群消息。输入 `/退出` 结束。

## 换成你自己的 Mini Agent

把一份可以交给模型的短文档放到 `my-agent/资料/`，在 `my-agent/要求.md` 里写一句你希望它怎样回答。比如“帮我回答新同事的入职问题，先说去哪里办理，再贴上原话。”输入 `/刷新` 清空对话，接着问。每次提问都会重新读取偏好和文件清单。

资料只读这一层里的普通 UTF-8 Markdown（`.md`）和文本文件（`.txt`），每份最多 24 KB。草稿另存到 `my-agent/草稿/`。个人目录已列入 Git 忽略规则，分享模板时也要把它排除。

希望它多一个本领时，退出 Mini Agent，把下面这段发给 Codex 或 dsh。

> 请给 Mini Agent 增加一个只读工具 list_drafts。问“之前存过哪些草稿”时，让模型自己决定是否调用它。只列出 my-agent/草稿 里普通 .txt 文件的文件名，不读正文，不跟随链接。还没保存过就返回空列表。沿用现有工具的写法，只改 examples/my-agent 下的代码和测试。用临时目录验证有草稿、没有草稿和存在链接三种情况，运行 npm run test:my-agent。不要查看我的资料、草稿或密钥，不要调用真实模型。最后告诉我怎样试用。

改好后先用临时目录做[离线核对](#check-drafts)。再用 `npm run my-agent` 启动，问“之前存过哪些草稿？”把结果和本地文件夹对一下。想自己动手，可以先看[第 22 章的六层分工和接入示例](#layers)。

## 换模型或排查问题

- DeepSeek 返回 401 时核对 Key，402 时检查 API 余额，429 时稍后再试。
- 使用其他支持工具调用的 Chat Completions 服务时，在本机设置 `MY_AGENT_BASE_URL` 和 `MY_AGENT_MODEL`。地址填到 API 根路径，例如 `http://127.0.0.1:1234/v1`。程序会追加 `chat/completions`。自定义服务只使用自己的 `MY_AGENT_API_KEY`，不会沿用 DeepSeek Key。本机免密服务可以留空。
- 读代码时从 `agent.mjs` 的 `ask` 开始。工具请求、执行结果和下一次模型请求在这里连起来。`tools.mjs` 定义工具和读写范围，`cli.mjs` 处理对话与保存确认。每次提问最多请求模型 6 次。第 6 次可以直接答复。如果它还要求调用工具，程序会在执行前停止，连保存确认也不会弹出。
- `npm run test:my-agent` 使用临时资料和本地替身，能检查程序行为。真实模型如何选工具、能不能根据新通知改口，需要你在对话里验证。

<a id="layers"></a>

## 第 22 章的六层，在 Mini Agent 里怎么找？

先问一句“之前存过哪些草稿？”如果模型只凭刚才的聊天答出一个文件名，能证明这个文件还在吗？

| 分工 | 这次提问由谁负责 |
| --- | --- |
| 用户交互层 | [cli.mjs](cli.mjs) 接收问题、显示调用记录。保存前也在这里让你看拟稿。 |
| 业务层 | “只列文件名，不读正文”是这次的规则。模型可以看到工具说明，真正限制它能读什么的是宿主代码。 |
| 服务编排层 | 只在本机查一个目录，结果直接回到对话。没有单独的服务负责发送、重试或跨服务交付。 |
| 执行引擎层 | [agent.mjs](agent.mjs) 的 `ask` 把请求交给 [tools.mjs](tools.mjs) 的 `execute`，再把回执连同调用编号交给下一轮。 |
| 模型层 | 模型根据问题和工具说明决定是否请求清单，再根据回执回答。 |
| 数据与证据层 | `my-agent/草稿/` 里的实际文件可以当场核对。程序没保存历次目录快照，今天的清单不能证明昨天有哪些草稿。 |

Python 版在 [mini_agent.py](../../python/mini_agent.py) 里找 `interactive`、`ask` 和 `execute`。先顺着现成的 `save_draft` 看一次。保存要征得确认，查清单只需返回名字，两次都要把结果交回模型。

### 23.5　加了工具，为什么不用改主循环？

原版只有 `read_note` 和 `save_draft`。你可以自己写，也可以拿下面的例子检查研发 Agent 的改动。任选一种语言。

<details>
<summary>JavaScript　在 tools.mjs 的 tools 数组里增加一项</summary>

```js
{
  name: 'list_drafts',
  description: '列出已保存的草稿文件名，不读正文。',
  input: {},
  async run(_, { home }) {
    if (!(await lstat(home)).isDirectory()) return { error: '请检查个人目录。' };
    const dir = join(home, '草稿');
    try {
      if (!(await lstat(dir)).isDirectory()) return { error: '请检查草稿目录。' };
      const entries = await readdir(dir, { withFileTypes: true });
      return { files: entries.filter(e => e.isFile() && e.name.endsWith('.txt'))
        .map(e => e.name).sort() };
    } catch (error) {
      if (error.code === 'ENOENT') return { files: [] };
      throw error;
    }
  },
},
```

`definitions = tools.map(...)` 生成工具清单，`ask` 把它交给 `next`，随问题一起发给模型。`execute` 用 `tools.find(...)` 找到同名工具并调用它的 `run`。重新启动程序后，这两处都能看见新增的那一项。

</details>

<details>
<summary>Python　在 mini_agent.py 里改两处</summary>

在 `TOOLS` 列表定义之后追加一项。

```python
TOOLS.append(tool("list_drafts", "列出已保存的草稿文件名，不读正文。", {}))
```

在 `execute` 里的 `args = call["args"]` 后面加一个分支。

```python
    if call["name"] == "list_drafts" and args == {}:
        directory(home)
        drafts = home / "草稿"
        try:
            directory(drafts)
            entries = list(drafts.iterdir())
        except FileNotFoundError:
            return {"files": []}
        return {"files": sorted(p.name for p in entries
                                if p.name.endswith(".txt") and S_ISREG(p.lstat().st_mode))}
```

只改 `TOOLS`，模型能提出请求，宿主却找不到处理它的分支。只改 `execute`，模型收到的工具清单里又缺了这一项。

</details>

<a id="check-drafts"></a>

### 不用 Key 怎么核对？

给自己的离线测试准备一个临时目录。让模型替身先检查收到的工具清单，再请求 `list_drafts`，参数为 `{}`，调用编号为 `d1`。第二次请求里最后一条消息应当是 `role: "tool"`、`tool_call_id: "d1"`。解析它的 `content`，再对照下面的结果。

| 临时目录里有什么 | 例子应当返回什么 |
| --- | --- |
| 还没有草稿目录 | `{"files":[]}`，查完也没有新建目录 |
| 有普通文件 `周末提醒.txt`、`备注.md` 和指向目录外测试文件的链接 `旧通知.txt` | `{"files":["周末提醒.txt"]}`，不含正文 |
| 整个草稿目录是指向别处的链接 | 返回错误，不列出目标目录里的文件 |

在根目录运行 `npm run test:my-agent` 或 `python3 -m unittest discover -s python -v`。原有测试只覆盖原版行为，记得在测试输出里找到自己新增的用例。最后再用真实模型问一次，检查它会不会主动查清单。
