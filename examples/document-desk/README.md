# 文档比较工作台

使用合成手册和确定性网关替身，演示读取、工具回执、报告文件与顺序冷恢复。

在仓库根目录运行：

```bash
node examples/document-desk/src/demo.mjs
node --test examples/document-desk/test/desk.test.mjs
```

结果写入 `.runs/demo/`：`run.jsonl` 是运行记录，`artifacts/save-report/report.md` 是报告。两版都在第 2 页介绍导出。报告里的 [2] 是第二条引用，指向 B 版第 2 页。再次运行会读取已有完成记录。若之前跑过旧版，请用 `--state .runs/new-pages` 指定一个新目录。

需要演示恢复时，用 `--state .runs/recovery` 选一个新目录，先加 `--interrupt-after-save` 运行，再用同一目录普通运行。首次以 75 退出，第二次补齐回执，不创建第二份报告。

推荐 Node 22.13+、24 或 26 LTS，固定复现版本为 `26.11.1`；一个状态目录只由一个进程写入。不使用真实模型或业务数据。
