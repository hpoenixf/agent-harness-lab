# 四个离线练习：方法提到的工具、两张表里的同一个数

这里是公开 Lab 自己的教学材料：两个很小的宿主、两份虚构快照。没有模型调用、账号、网络请求或真实基金数据。不是某个生产版本的回放。以下从仓库根开始：

```sh
cd examples/research-workbench/lessons/skill-and-snapshots
```

## F-2、F-3：纸上的方法能在这个 Host 里用吗？

先看 [skill.md](fixtures/method/skill.md) 中的两个建议工具，再查实际宿主注册表：

```sh
node skill-preflight.mjs read-only
node skill-preflight.mjs with-save
```

只读 Host 只有 `read_page`。第一条的 `passed: true` 指方法格式和清单材料齐全，不代表能够保存：`hostReady: false` 和 `missingInSampleHost: ["save_report"]` 才回答能力问题。第二条换了示例 Host，读到的工具名完整，方法哈希不变。不把工具名当授权；检查不执行任何工具，也不会生成研究报告。示例的保存工具仅在内存里保存。完整研究工作台使用的是另一个工具名 `publish_report`，有它自己的授权和落盘测试。

源码：[skill-preflight.mjs](skill-preflight.mjs) 读取工具声明和材料 → [现有技巧目录](../../src/skills.mjs) 提供内容摘要 → [现有扩展宿主](../../src/extensions.mjs) 暴露实际工具描述。删除练习副本里的一项材料，`passed` 也会变为假。这里的 Markdown 只支持示例格式，不是通用技能验证器。

## F-4：同一段时间，两份序列的涨幅差多少？

```sh
node compare.mjs fixtures/alpha.json fixtures/beta.csv 2026-10-01 2026-10-31
```

先看结果单位，再看文件位置：

| 问题 | 结果 |
| --- | --- |
| 指数 A 从 100 到 108，B 从 200 到 206 | A 为 8%，B 为 3%；A 减 B 为 5 **个百分点**，不是 2 个指数点 |
| 年费用率的差 | 20 − 10 = 10 基点，即 0.10 个百分点 |
| 按证券 / 按行业分别计算重叠 | 8000 / 9000 基点；先按相同名称配对，每一项取较小值再求和 |

收益用相同币种、相同总回报指数口径和两个精确端点；费用与权重只比较同一快照日。完整配重的总数为 10000 基点；不完整则不算重叠。案例假设两个文件里的同名证券、行业口径一致，不做现实世界证券标识、分类、汇率或交易日转换。字段 `inputs` 指向实际文件的内容摘要，以及 JSON Pointer 或 CSV 行号。CSV 的带逗号行业名被双引号保护，支持行内双引号转义和 CRLF，不支持跨行字段。参考 [JSON](fixtures/alpha.json)、[CSV](fixtures/beta.csv) 和 [实现](compare.mjs)。

## F-5：没看到期末值，剩余部分还能说什么？

```sh
# 创建一个练习用 CSV，不修改原件；勿与已有同名文件混用
sed '/^observation,2026-10-31,/d' fixtures/beta.csv > short.csv
node compare.mjs fixtures/alpha.json short.csv 2026-10-01 2026-10-31
```

`returns.status` 是 `missing`，`value` 是 JSON 的 `null`，`gaps` 指向 `right.series.end`。费用差仍是 10 基点。算法不会回填旧值，也不会把缺失翻译成 0。只问收益时，直接说缺哪条观察即可。

在本目录运行回归：`node --test ../../test/skill-and-snapshots.test.mjs`。测试会另外构造缺行、真实零变化、全不重叠、覆盖不全、币种不同、快照日不同、格式错误等情况。
