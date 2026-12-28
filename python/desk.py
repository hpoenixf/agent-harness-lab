"""第 1、3、5、14、20、21 章与附录 C。故意固定答案，观察出处会不会跟着变。"""
from pathlib import Path
import json
from materials import A, B, encode, load, sha, source

CLAIM = "B 版导出支持 Markdown 和 PDF。[2]"
BODY = ("# 两版手册的导出格式\n\nA 版导出仅支持 Markdown。[1]\n" + CLAIM +
        "\n\n新版新增 PDF 导出，两版导出均不包含操作历史。\n")
DEFAULT = Path(".runs/python-desk")
REPORT = Path("artifacts/save-report/report.md")


def run(folder=DEFAULT, pages=(2, 2), interrupt=False):
    folder.mkdir(parents=True, exist_ok=True)
    journal = folder / "run.jsonl"
    events = [json.loads(s) for s in journal.read_text(encoding="utf-8").splitlines()] if journal.exists() else []

    def record(kind, **fields):
        event = dict(type=kind, **fields)
        with journal.open("a", encoding="utf-8") as stream:
            print(encode(event), file=stream)
        events.append(event)

    if not events:
        record("run_created", runId="comparison-1", pages=pages, grant={"documentIds": [A, B]})
    if list(events[0]["pages"]) != list(pages):
        raise ValueError("请换一个新的练习目录")
    if events[-1]["type"] == "completed":
        return load(folder / REPORT.with_name("publication.json"))

    # 固定脚本代替模型提出请求。恢复时不重复记录已经提出或派发的动作。
    def propose(calls):
        for event in events:
            if event["type"] != "model_returned":
                continue
            previous = event["response"]["calls"]
            if previous and previous[0]["id"] == calls[0]["id"]:
                if previous != calls:
                    raise ValueError("同一次请求的参数发生了变化")
                return previous
        # 旧版日志可能只有派发或回执，保留当时实际记录的顺序。
        if any(e["type"] == "tool_dispatched" and e["call"]["id"] == calls[0]["id"] for e in events):
            return calls
        record("model_returned", response=dict(text="", calls=calls))
        return calls

    def dispatch(call):
        prior = next((e["call"] for e in events if e["type"] == "tool_dispatched"
                      and e["call"]["id"] == call["id"]), None)
        if prior is None:
            record("tool_dispatched", call=call)
        elif prior != call:
            raise ValueError("同一调用编号的参数发生了变化")

    reads = [dict(name="read_page", id=call_id, args=dict(documentId=key, page=page))
             for key, page, call_id in zip((A, B), pages, ("read-a", "read-b"), strict=True)]
    citations = []
    for call in propose(reads):
        prior = next((e for e in events if e.get("callId") == call["id"]), None)
        if prior:
            row = prior["receipt"]["source"]
        else:
            dispatch(call)
            row = source(call["args"]["documentId"], call["args"]["page"],
                         events[0]["grant"]["documentIds"], call["id"])
            record("tool_returned", callId=call["id"], receipt=dict(status="ok", text=row["text"], source=row))
        citations.append(dict(number=len(citations) + 1, status="available", source=row))

    save, = propose([dict(id="save-report", name="publish_report",
                          args=dict(body=BODY, sourceIds=[c["source"]["id"] for c in citations]))])
    dispatch(save)
    body = save["args"]["body"]
    lines = [f"[{c['number']}] {r['title']}（{r['version']}），第 {r['page']} 页。"
             for c in citations for r in [c["source"]]]
    report = (body + "\n## 来源\n\n" + "\n".join(lines) + "\n").encode()
    publication = dict(body=body, citations=citations,
                       attachment=dict(path=REPORT.as_posix(), sha256=sha(report), mediaType="text/markdown"))
    (folder / REPORT.parent).mkdir(parents=True, exist_ok=True)
    for path, data in [(folder / REPORT, report),
                       (folder / REPORT.with_name("publication.json"), encode(publication).encode())]:
        if path.exists():
            if path.read_bytes() != data:
                raise ValueError("文件已改变，请换一个练习目录")
        else:
            with path.open("xb") as out:
                out.write(data)
    if interrupt:
        raise SystemExit(75)
    if not any(e.get("callId") == save["id"] for e in events):
        record("tool_returned", callId=save["id"], receipt=dict(status="ok", publication=publication))
    if events[-1]["type"] != "model_returned":
        record("model_returned", response=dict(text="报告已保存，可按引用回读两版手册的原文。", calls=[]))
    record("completed")
    return publication


def evidence(folder, mixed=False):
    outputs = []
    for name, pages in [("baseline", (2, 2)), ("mixed" if mixed else "wrong", (2, 1) if mixed else (1, 1)),
                        ("repaired", (2, 2))]:
        result = run(folder / name, pages)
        rows = [c["source"] for c in result["citations"]]
        outputs.append(dict(name=name, pages=[r["page"] for r in rows],
                            texts=[r["text"] for r in rows], claim=CLAIM))
    return outputs
