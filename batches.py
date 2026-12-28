"""第 9、15 章。在 limits.csv 所在目录运行，按版本核对每周备份三千条所需的次数。"""
import csv
from math import ceil

limits = {}
with open("limits.csv", encoding="utf-8-sig", newline="") as file:
    for row in csv.DictReader(file):
        version = row["version"]
        limit = int(row["maxExportRows"])
        if version in limits or limit <= 0:
            raise ValueError(f"请核对 {version} 的版本和上限")
        limits[version] = limit

before, after = limits["A"], limits["B"]
old, new = ceil(3000 / before), ceil(3000 / after)
increase = (after - before) / before
reduction = (old - new) / old
print(f"每次多导出 {after - before} 条，上限提高了 {increase:.0%}。")
print(f"每周从 {old} 次减到 {new} 次，操作次数减少了 {reduction:.1%}。")
