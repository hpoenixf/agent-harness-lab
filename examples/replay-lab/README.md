# 看见“交付成功”和“回答正确”的差别

只需仓库支持的 Node 版本，不安装依赖、不接模型、不上传资料。以下命令从仓库根目录运行。这里的回放使用公开的合成手册及固定回答，不是生产数据，也不是在线模型成绩。

## 同一份答案换一条规则

```sh
node examples/document-desk/src/demo.mjs --state .runs/reader-desk
node examples/replay-lab/score.mjs report .runs/reader-desk/artifacts/save-report/report.md
node examples/replay-lab/score.mjs batch
```

第一条用原有文档台生成实际报告。第二条保留原件，仅在内存将副本里 B 手册的第 2 页（导出）改成第 1 页（保存）。v1 只看答案行，原件和错页都通过；v2 加查脚注，原件 2/2、错页 1/2 并判失败。另一个副本 reordered 只把两个格式名交换次序，v1 给 0/1，v2 给 1/2，两次都没通过。精确文字匹配不能识别任意释义，也不能取代人核对上下文。工作台原有 `evaluate` 验下载与回读，不负责这项固定错页判定。

`batch` 固定六项任务及五条结果。三项完成，其中一份答案有正确数字、又同时出现绝对保证，得 1 分但被否决。全量通过 1/6、完成项通过 1/3，完成项平均得分 2/3；失败、排队、缺行显式区分，均无分数。删除保证句后全量通过变 2/6，但平均分不变。合成题表在 [fixtures/roster.json](fixtures/roster.json)，原答在 [fixtures/answers.json](fixtures/answers.json)，[score.mjs](score.mjs) 只负责评分。`score ROSTER.json RESULTS.json` 可替换各自的 JSON 数组，重复 ID、名单外结果和状态/回答不配对会报错。

要自己改动输入、回放并查看一个真实错页副本：

```sh
cp examples/replay-lab/fixtures/answers.json .runs/my-replay-answers.json
node examples/replay-lab/score.mjs score examples/replay-lab/fixtures/roster.json .runs/my-replay-answers.json
node examples/replay-lab/score.mjs make-wrong-page .runs/reader-desk/artifacts/save-report/report.md .runs/my-wrong-page.md
node examples/replay-lab/score.mjs report .runs/reader-desk/artifacts/save-report/report.md .runs/my-wrong-page.md
```

请先运行本页第一条文档台 demo。题表行是 `{id,lines,veto}`：每一条完整匹配的行得 1 分，出现否决短语即使满分也不能判通过。原答行是 `{id,state,answer}`，只为 completed 填 answer；名册有题但原答缺行就记 missing。可在副本里删除 estimate 回答的第二句，独立重新运行 score。make-wrong-page 拒绝覆盖任何已有目标，包括原报告；report 的双文件模式要求只改了指定脚注，否则报错。

## 按题核对历史记录

运行 `node examples/replay-lab/records.mjs` 或 `python3 python/lab.py records`。脚本按[汇总中的模型和问题](../../docs/live-runs/2026-10-25/summary.json)逐份查第二批的八个文件，对照题目，数模型往返和工具开始事件。第一批仅有汇总，无法从中还原每次请求的 HTTP 状态。这里不发新请求，也不对答案作语义判分。

## 把报告带到另一台机器

```sh
node examples/replay-lab/bundle.mjs export .runs/reader-desk .runs/reader-export
```

目标须不存在；第二次导出到相同目录会拒绝，不覆盖。把输出的 `manifestSha256` 通过另一条可信渠道保管。将 **整个** reader-export 目录复制到另一处后，无须原 Run 即可复核：

```sh
node examples/replay-lab/bundle.mjs verify PATH_TO_COPY ORIGINAL_MANIFEST_SHA256
```

包只有 report.md、citations.json、manifest.json。正文从已保存的结构化正文逐字导出，不靠“来源”标题截断；来源另存为带原编号的公开合成手册页，其他来源仅计数，不输出原路径、URL 或内容。**正文没有被脱敏**，对外给人之前仍须自己读一遍。哈希比较证明文件相对于带出的摘要没变，不认证发布者、授权或结论。不要把可能被一起替换的包内摘要当作独立可信的摘要。

```sh
node --test examples/document-desk/test/replay-lab.test.mjs
```

测试另建临时练习数据，演示保存前拒绝、保留原编号、丢掉私人引用、复制后移除源状态、三个文件逐一更改均失败，以及拒绝用符号链接替代文件；不接触已有练习目录。
