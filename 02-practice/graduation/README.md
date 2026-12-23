# 毕业设计 · 剧团借场地

志愿者打算借青禾小厅排练。周六 14:00 开场，16:00 结束。算上轮椅位、准备和整理，剧团能按时进场吗？如果最晚能推迟半小时，结束时间仍不变呢？

先完成第 1 章，在根目录运行 `npm run setup`。打开 `02-practice/mine/theatre/material.mjs`，先在纸上算出需要几把普通椅、进场和离场的钟点。所有场馆、人物和资料都为练习虚构。资料里没有实时档期，程序也不提供预约。

| 步骤 | 在 mine/theatre 里完成 | 自己先验一次 |
| --- | --- | --- |
| 1 | 读 material.mjs，按活动日期挑一版说明 | 恰好在换季日，两版都适用吗 |
| 2 | 在 rules.mjs 核对人数与轮椅位 | 撤椅以后还够坐吗 |
| 3 | 在 review.mjs 核对占用时间和原文 | 比较 14:14、14:15，为什么只差一分钟 |
| 4 | 在 advisor.mjs 复核候选时刻 | 延后开场能消除座位不足吗 |
| 5 | 在 proposal.mjs 限制工具和参数 | 用 live.json 回放重复建议，别调用预约服务 |
| 6 | 在 plan.mjs 生成报告，复用 ../01.mjs | 用两个编号保存，再开新进程核对旧报告 |

随初始化提供五份测试和一份本机模型实录。写完从仓库根目录运行以下命令。第一条检查自己的项目，第二条检查参考项目。

```sh
npm run check -- graduation
npm run reference -- graduation
```

从 `02-practice/mine` 运行以下命令，比较两种安排。重复做实验时请换两个未用过的编号，别覆盖已有报告。

```sh
node theatre/plan.mjs new early 14:00
node theatre/plan.mjs new later 14:15
node theatre/plan.mjs open early
```

把两个报告交给同伴，只让他看报告。能否指出腾出准备时间要少排练几分钟？能否分清“已知条件没有冲突”和“已经订到”？有一项说不清，就回去改报告。
