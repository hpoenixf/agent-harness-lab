"""从 Lab 根目录运行 python3 python/lab.py --help。只用标准库。"""
import argparse
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile

import bundle
import delivery
import desk
import lessons
import mcp_pages
import mini_agent
import replay
import retrieval
import workbench
from materials import MANUALS, search
from store import Store

DEFAULT = Path(".runs/python-workbench")


def parser():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    for name in ("parameters", "mcp", "hooks", "memory", "context", "budget", "permission",
                 "clarify", "records", "batch", "evidence", "mixed", "stream"):
        commands.add_parser(name)
    commands.add_parser("skill").add_argument("--with-save", action="store_true")
    commands.add_parser("snapshots").add_argument("--csv", type=Path)
    batches = commands.add_parser("batches")
    batches.add_argument("--csv", type=Path)
    batches.add_argument("total", type=int, nargs="?", default=3000)
    commands.add_parser("search").add_argument("query", nargs="?", default="PDF")
    commands.add_parser("vectors").add_argument("--local", action="store_true")
    commands.add_parser("generate").add_argument("questions", nargs="+")
    commands.add_parser("mini").add_argument("--init", action="store_true")
    commands.add_parser("report").add_argument("path", nargs="?", type=Path, default=desk.DEFAULT / desk.REPORT)
    for name in ("export", "verify"):
        sub = commands.add_parser(name)
        sub.add_argument("folder", type=Path)
        if name == "verify":
            sub.add_argument("digest")
        else:
            sub.add_argument("--state", type=Path, default=desk.DEFAULT)
    for name in ("desk", "demo", "resume", "inspect", "observe", "background", "cancel",
                 "serve", "evaluate", "wrong", "dossier"):
        sub = commands.add_parser(name)
        sub.add_argument("--state", type=Path, default=desk.DEFAULT if name == "desk" else DEFAULT,
                         required=name == "wrong")
        if name in {"desk", "demo", "background"}:
            sub.add_argument("--interrupt-after-save", action="store_true")
        if name in {"demo", "resume", "background"}:
            sub.add_argument("--live", action="store_true")
        if name == "serve":
            sub.add_argument("--port", type=int, default=0)
    return cli


def inspect_run(state, command):
    store = Store(state)
    try:
        if command == "cancel":
            store.cancel()
        run = store.get("run")
        events = store.events()
        if command == "observe":
            replies = [e["turn"] for e in events if e["type"] == "assistant"]
            requests = sum(e["type"] == "model-request" for e in events)
            tokens = [t.get("usage", {}).get("total_tokens") for t in replies]
            known = requests and len(tokens) == requests and all(type(n) is int for n in tokens)
            return dict(runId=run["id"], state=run["status"], requests=requests, returned=len(replies),
                        totalTokens=sum(tokens) if known else None, remaining=run["remaining"],
                        timeline=[e for e in events if e["type"] in {"tool-start", "tool-result", "child-read"}])
        return dict(run=run, events=events, publications=store.all("publication"))
    finally:
        store.db.close()


def main(args):
    cmd = args.command
    if cmd == "desk":
        result = desk.run(args.state, interrupt=args.interrupt_after_save)
        print(args.state / desk.REPORT)
        print(args.state / "run.jsonl")
        return result
    if cmd == "parameters":
        return lessons.parameters()
    if cmd == "mcp":
        return mcp_pages.client()
    if cmd == "stream":
        return lessons.stream()
    if cmd == "mini":
        home = Path("my-agent")
        mini_agent.prepare(home)
        if args.init:
            return "已准备好 my-agent/资料 和 my-agent/要求.md，未调用模型。"
        return mini_agent.interactive(home)
    if cmd == "skill":
        return lessons.skill(args.with_save)
    if cmd == "snapshots":
        return lessons.snapshots(args.csv)
    if cmd == "batches":
        return lessons.batches(args.total, args.csv)
    if cmd == "search":
        return search(args.query, MANUALS)
    if cmd == "vectors":
        return retrieval.compare(args.local)
    if cmd == "generate":
        return retrieval.generate(args.questions)
    if cmd == "clarify":
        return lessons.clarify()
    if cmd == "permission":
        return lessons.permission()
    if cmd in {"hooks", "budget", "memory", "context"}:
        return lessons.experiment(cmd)
    if cmd == "report":
        return replay.replay(args.path)
    if cmd == "batch":
        return replay.batch()
    if cmd == "records":
        return replay.records()
    if cmd in {"evidence", "mixed"}:
        Path(".runs").mkdir(exist_ok=True)
        folder = Path(tempfile.mkdtemp(dir=".runs", prefix="python-evidence-"))
        return dict(folder=str(folder), cases=desk.evidence(folder, cmd == "mixed"))
    if cmd == "export":
        return bundle.export(args.state, args.folder)
    if cmd == "verify":
        return bundle.verify(args.folder, args.digest)
    if cmd in {"inspect", "observe", "cancel"}:
        return inspect_run(args.state, cmd)
    if cmd == "background":
        args.state.mkdir(parents=True, exist_ok=True)
        command = [sys.executable, "-X", "utf8", __file__, "demo", "--state", str(args.state)]
        if args.live:
            command.append("--live")
        if args.interrupt_after_save:
            command.append("--interrupt-after-save")
        with (args.state / "worker.log").open("ab") as log:
            child = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
        return dict(status="started", pid=child.pid)
    if cmd == "serve":
        if not (args.state / "python.sqlite").is_file():
            raise ValueError(f'请先在 Lab 根目录运行 python3 python/lab.py demo --state "{args.state}" 生成报告。')
        with delivery.reader(args.state, args.port) as server:
            print(f"http://127.0.0.1:{server.server_port}", flush=True)
            if sys.stdout.isatty():
                print("看完回到这个终端，按 Ctrl+C 停止阅读服务。")
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                return
    if cmd == "evaluate":
        return delivery.evaluate(args.state)
    if cmd == "dossier":
        return delivery.dossier(args.state)
    if cmd == "wrong":
        args.state.mkdir(parents=True, exist_ok=False)
        return workbench.run(args.state, wrong=True)
    return workbench.run(args.state, live=args.live, resume=cmd == "resume",
                         interrupt=getattr(args, "interrupt_after_save", False))


if __name__ == "__main__":
    try:
        value = main(parser().parse_args())
        if value is not None:
            print(json.dumps(value, ensure_ascii=False, indent=2))
        if isinstance(value, dict) and value.get("status") == "paused":
            raise SystemExit(2)
    except (OSError, ValueError, KeyError, sqlite3.Error) as error:
        raise SystemExit(str(error))
