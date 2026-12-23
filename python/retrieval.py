"""第 11 章。原文与预计算向量沿用 JS 实验。"""
import json
import math
from urllib.request import urlopen
from gateway import post
from materials import ROOT, MANUALS, B, encode, load, search

VECTORS = ROOT / "vector-lab"
OLLAMA = "http://127.0.0.1:11434/api/"


def rank(query, pages):
    scores = [(i, sum(x * y for x, y in zip(query, row["vector"], strict=True)))
              for i, row in enumerate(pages, 1)]
    return sorted(scores, key=lambda pair: -pair[1])[:2]


def compare(local=False):
    data = load(VECTORS / ("vectors.local.json" if local else "vectors.json"))
    if [row["text"] for row in data["pages"]] != MANUALS[B]["pages"]:
        raise ValueError("向量和原文版本不一致")
    for row in data["pages"] + data["questions"]:
        v = row["vector"]
        if len(v) != data["dimensions"] or not math.isclose(math.hypot(*v), 1, abs_tol=1e-6):
            raise ValueError("请检查向量维度和长度")
    for q in data["questions"]:
        print("提问", q["text"])
        hits = search(q["text"], [B], 2)
        print("关键词", "、".join(f"第 {r['page']} 页" for r in hits) or "无结果")
        for page, score in rank(q["vector"], data["pages"]):
            print("向量 第", page, "页", f"{score:.3f}", data["pages"][page - 1]["text"])


def generate(questions):
    model = "bge-m3:latest"
    texts = MANUALS[B]["pages"] + questions
    with urlopen(OLLAMA + "tags", timeout=10) as response:
        models = json.load(response)["models"]
    info = next((m for m in models if m["name"] == model), None)
    if not info:
        raise ValueError("请先运行 ollama pull bge-m3")
    with post(OLLAMA + "embed", dict(model=model, input=texts, truncate=False)) as r:
        vectors = json.load(r)["embeddings"]
    rows = []
    for text, v in zip(texts, vectors, strict=True):
        length = math.hypot(*v)
        if len(v) != 1024 or not math.isfinite(length) or not length:
            raise ValueError("无效向量")
        rows.append(dict(text=text, vector=[x / length for x in v]))
    data = dict(model=model, digest=info["digest"], dimensions=1024, pages=rows[:4], questions=rows[4:])
    (VECTORS / "vectors.local.json").write_text(encode(data), encoding="utf-8")
