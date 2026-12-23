"""第 21 章。只读冻结答案和真实运行记录，不再请求模型。"""
from materials import ROOT, load
from desk import CLAIM

FIXTURES = ROOT / "examples/replay-lab/fixtures"


def grade(roster, results):
    rows = {row["id"]: row for row in results}
    keys = {r["id"] for r in roster}
    if len(keys) != len(roster) or len(rows) != len(results) or not rows.keys() <= keys:
        raise ValueError("重复或未知题号")
    cases, scored = [], []
    for task in roster:
        key = task["id"]
        row = rows.get(key, {"state": "missing"})
        if row["state"] != "completed":
            if row["state"] not in {"failed", "pending", "missing"} or row.get("answer") is not None:
                raise ValueError("状态和答卷不一致")
            cases.append(dict(id=key, state=row["state"], judgment="unscored", points=None, fraction=None))
            continue
        answer = row["answer"]
        lines = {line.strip() for line in answer.splitlines()}
        matched = [line in lines for line in task["lines"]]
        vetoed = [text for text in task["veto"] if text in answer]
        outcome = "blocked" if vetoed else "pass" if all(matched) else "fail"
        case = dict(id=key, state="completed", judgment=outcome, points=sum(matched), max=len(matched),
                    fraction=sum(matched)/len(matched), matched=matched, vetoed=vetoed)
        cases.append(case)
        scored.append(case)
    passed = sum(c["judgment"] == "pass" for c in scored)
    return dict(cases=cases, metrics=dict(
        passAll=dict(numerator=passed, denominator=len(roster)),
        passCompleted=dict(numerator=passed, denominator=len(scored)),
        meanCompleted=sum(c["fraction"] for c in scored)/len(scored) if scored else None,
        blocked=sum(c["judgment"] == "blocked" for c in scored)))


def batch():
    roster = load(FIXTURES / "roster.json")
    rows = load(FIXTURES / "answers.json")
    changed = [dict(row, answer="预计导出 40 条。") if row["id"] == "estimate" else row for row in rows]
    return dict(baseline=grade(roster, rows), withoutVetoSentence=grade(roster, changed))


def replay(path):
    text = path.read_text(encoding="utf-8")
    correct = "[2] 产品手册 B（2.0），第 2 页。"
    if text.splitlines().count(correct) != 1 or CLAIM not in text.splitlines():
        raise ValueError("请用本版文档台生成的原始报告")
    answers = dict(original=text, wrongPage=text.replace(correct, correct.replace("第 2 页", "第 1 页")),
                   reordered=text.replace(CLAIM, "B 版导出支持 PDF 和 Markdown。[2]"))
    scores = {}
    for version, lines in {"v1": [CLAIM], "v2": [CLAIM, correct]}.items():
        rubric = [dict(id="export", lines=lines, veto=[])]
        scores[version] = {}
        for name, answer in answers.items():
            result = grade(rubric, [dict(id="export", state="completed", answer=answer)])
            scores[version][name] = result["cases"][0]
    return dict(modelRequests=0, comparison=scores)


def records():
    path = ROOT / "docs/live-runs/2026-10-25"
    summary = load(path / "summary.json")
    records = []
    for model in summary["models"]:
        for task, question in summary["tasks"].items():
            name = f"{model}--{task}.json"
            item = load(path / name)
            ref = next(r for r in summary["results"] if r["model"] == model and r["task"] == task)
            requests = len(item["modelExchange"])
            calls = sum(e["type"] == "tool-start" for e in item["executionEvents"])
            if (item["model"], item["task"]["input"], requests, calls) != (
                    model, question, ref["requests"], ref["toolCalls"]):
                raise ValueError("原始记录和汇总不符：" + name)
            records.append(dict(file=name, requests=requests, toolCalls=calls,
                                semantic=item["delivery"]["semantic"]["status"]))
    return dict(firstBatch=summary["firstBatch"], records=records)
