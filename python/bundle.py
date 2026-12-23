"""第 15 章。与 JS 互通的三文件交付包。"""
import json
from materials import MANUALS, sha, source

FILES = {"report.md", "citations.json"}


def regular(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 4*1024*1024:
        raise ValueError("需要普通小文件")
    return path.read_bytes()


def formatted(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()


def export(state, dest):
    if any(p.is_symlink() for p in [state, state/"artifacts", state/"artifacts/save-report"]):
        raise ValueError("不允许链接目录")
    events = [json.loads(line) for line in regular(state / "run.jsonl").splitlines()]
    pub = next((e["receipt"]["publication"] for e in reversed(events)
                if e.get("callId") == "save-report" and e.get("receipt", {}).get("publication")), None)
    if not pub or sha(regular(state/"artifacts/save-report/report.md")) != pub["attachment"]["sha256"]:
        raise ValueError("没有对应的保存回执")
    items = []
    for n, citation in enumerate(pub["citations"], 1):
        row = citation.get("source")
        if citation["number"] != n:
            raise ValueError("编号有误")
        if not row or row["documentId"] not in MANUALS:
            continue
        actual = source(row["documentId"], row["page"], MANUALS, "export")
        if citation["status"] == "available" and row["id"] == actual["id"]:
            items.append(dict(number=n, **{k: actual[k] for k in ("documentId","title","version","page","text")}))
    omitted = len(pub["citations"]) - len(items)
    data = {"report.md": pub["body"].encode(), "citations.json": formatted(
        dict(schema="lab-citations@1", items=items, omitted=omitted))}
    files = {name: dict(bytes=len(content), sha256=sha(content)) for name, content in data.items()}
    data["manifest.json"] = formatted(dict(schema="lab-bundle@1", files=files))
    dest.mkdir(mode=0o700)
    for name, content in data.items():
        with (dest/name).open("xb") as f:
            f.write(content)
    return dict(manifestSha256=sha(data["manifest.json"]), citations=len(items), omitted=omitted)


def verify(folder, expected):
    if folder.is_symlink() or {p.name for p in folder.iterdir()} != FILES | {"manifest.json"}:
        raise ValueError("请核对交付目录")
    raw = regular(folder/"manifest.json")
    if sha(raw) != expected:
        raise ValueError("清单已改变")
    data = json.loads(raw)
    if data["schema"] != "lab-bundle@1" or set(data["files"]) != FILES:
        raise ValueError("清单格式错误")
    for name in FILES:
        content = regular(folder/name)
        if data["files"][name] != dict(bytes=len(content), sha256=sha(content)):
            raise ValueError(name + " 已改变")
    return dict(verified=True, files=3, manifestSha256=expected, semanticQuality="unreviewed")
