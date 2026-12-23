// 第 9、15 章。只读随书两列、没有引号和换行字段的简易 CSV。
import { readFile } from "node:fs/promises";
import { manuals } from "../../shared/manuals.mjs";

const [, , file] = process.argv;
const limits = new Map();
if (file) {
  const rows = (await readFile(file, "utf8")).trim().split(/\r?\n/);
  if (rows.shift() !== "version,maxExportRows") throw Error("请核对列名");
  for (const row of rows) {
    const [version, value] = row.split(",");
    if (!/^[AB],[1-9]\d*$/.test(row) || !Number.isSafeInteger(Number(value)) || limits.has(version))
      throw Error("请核对版本和上限");
    limits.set(version, Number(value));
  }
} else {
  limits.set("A", manuals["manual-a-v1"].metrics.maxExportRows);
  limits.set("B", manuals["manual-b-v2"].metrics.maxExportRows);
}
if (limits.size !== 2) throw Error("需要 A、B 两行");
const before = limits.get("A"), after = limits.get("B");
const old = Math.ceil(3000 / before), current = Math.ceil(3000 / after);
console.log("每次多导出 %d 条，上限提高了 %d%%。", after - before, (after - before) / before * 100);
console.log("每周从 %d 次减到 %d 次，操作次数减少了 %s%%。", old, current, ((old - current) / old * 100).toFixed(1));
