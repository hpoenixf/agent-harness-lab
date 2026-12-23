"""文档台、MCP 和工作台从同一个 JSON 文件读原文。"""
import hashlib
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "examples/research-workbench"
A, B = "manual-a-v1", "manual-b-v2"


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False)


def sha(data):
    return hashlib.sha256(data).hexdigest()


MANUALS = load(ROOT / "shared/manuals.json")
READ_SCHEMA = {
    "type": "object", "required": ["documentId", "page"], "additionalProperties": False,
    "properties": {"documentId": {"type": "string", "enum": list(MANUALS)},
                   "page": {"type": "integer", "minimum": 1}},
}


def read_page(documentId, page, grant):
    if documentId not in grant or documentId not in MANUALS:
        raise PermissionError("不在本次授权范围内")
    manual = MANUALS[documentId]
    if type(page) is not int or page < 1:
        raise ValueError("页码必须是正整数")
    if page > len(manual["pages"]):
        raise IndexError(f"PAGE_NOT_FOUND: {documentId} 只有 {len(manual['pages'])} 页。")
    return dict(documentId=documentId, version=manual["version"], page=page,
                pageCount=len(manual["pages"]), text=manual["pages"][page - 1])


def source(doc, page, grant, call):
    row = read_page(doc, page, grant)
    digest = sha(row["text"].encode())
    return dict(row, id=f"{doc}:p{page}:{digest[:12]}", title=MANUALS[doc]["title"],
                readId=call, representation="text", hash=digest)


def search(query, grant, limit=6):
    words = re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", query).lower())
    terms = []
    for word in dict.fromkeys(words):
        terms.append(word)
        if re.fullmatch(r"[\u3400-\u9fff]{3,}", word):
            terms.extend(word[i:i + 2] for i in range(len(word) - 1))
    hits = []
    for key in sorted(set(grant) & MANUALS.keys()):
        for page, text in enumerate(MANUALS[key]["pages"], 1):
            score = sum(t in text.lower() for t in terms)
            if score:
                hits.append(dict(documentId=key, page=page, score=score, text=text))
    return sorted(hits, key=lambda row: -row["score"])[:limit]
