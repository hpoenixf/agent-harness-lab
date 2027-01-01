# 课堂演示与研究复现

**两份报告都拿了 10/10，哪份把增量写错了？** 按[环境说明](../start/README.md)准备 Node.js，在仓库根目录的同一个 Bash 终端运行以下命令。先让大家看 `delivery` 决定是否交卷，再揭开 `delta` 的 `expected` 和 `written`。从 1,000 条增加到 5,000 条，增量是多少？

```sh
base=$(mktemp -d)
node examples/research-workbench/src/cli.mjs demo --state "$base/normal"
node wrong-report.mjs "$base/wrong"
node read-dossier.mjs "$base/normal"
node read-dossier.mjs "$base/wrong"
```

- **重放已有结果**　[评分回放](../../examples/replay-lab/README.md) · [两模型四题的历史记录](../../docs/live-runs/2026-10-25/README.md) · [第二卷的乱序、并发和恢复实验](../../02-practice/studio/README.md)。
- **自己做对照**　固定输入和预算，每轮只改一个条件。保留失败样例、原文出处和运行记录。模拟脚本能检查流程。要比较真实模型，请看[四题运行说明](../../docs/live-evaluation.md)，调用可能计费。

## 研究路线图

[上下文选择实验 #3](https://github.com/hpoenixf/agent-harness-lab/issues/3)比较完整历史、滑窗与结构化状态，追查更正在哪一步丢失。[规划与重规划实验 #4](https://github.com/hpoenixf/agent-harness-lab/issues/4)固定上下文，注入缺页或超时，判断多规划一次是否值得。进度与验收记录见各任务。

[返回 Lab 首页](../../README.md)
