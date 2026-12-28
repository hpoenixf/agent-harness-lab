"""python3 -m unittest discover -s python -v，无需 Node 或 API Key。"""
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import StringIO
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

import bundle
import delivery
import desk
import gateway
import lessons
import mcp_pages
import mini_agent
import mini_loop
import replay
import retrieval
import workbench
from materials import A, B, encode, read_page
from store import Store, Paused


class Lab(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name).resolve()

    def test_loop(self):
        for limit, count, answer in [(3, 2, "未读第 2 页"), (4, 3, "依据是第 2 页")]:
            with patch.object(mini_loop, "order", [1, 3, 2]), redirect_stdout(StringIO()) as log:
                self.assertIn(answer, mini_loop.ask(mini_loop.task, limit))
                self.assertEqual(log.getvalue().count("轮读到"), count)

    def test_desk_save_stages(self):
        journal = self.home / "run.jsonl"

        def stages():
            return [json.loads(line) for line in journal.read_text(encoding="utf-8").splitlines()
                    if "不包含操作历史" in line]

        with self.assertRaises(SystemExit):
            desk.run(self.home, interrupt=True)
        self.assertTrue((self.home / desk.REPORT).exists())
        self.assertEqual([e["type"] for e in stages()], ["model_returned", "tool_dispatched"])
        publication = desk.run(self.home)
        proposal, dispatch, result = stages()
        self.assertEqual(proposal["response"]["calls"], [dispatch["call"]])
        self.assertEqual(dispatch["call"]["id"], result["callId"])
        self.assertEqual(result["type"], "tool_returned")
        self.assertEqual(result["receipt"]["publication"], publication)
        before = journal.read_bytes()
        desk.run(self.home)
        self.assertEqual(journal.read_bytes(), before)

    def test_desk_and_replay(self):
        with self.assertRaises(SystemExit):
            desk.run(self.home, interrupt=True)
        desk.run(self.home)
        comparison = replay.replay(self.home / desk.REPORT)["comparison"]
        self.assertEqual(comparison["v1"]["wrongPage"]["judgment"], "pass")
        self.assertEqual(comparison["v2"]["wrongPage"]["judgment"], "fail")
        self.assertEqual(comparison["v1"]["reordered"]["points"], 0)
        self.assertEqual(desk.evidence(self.home, True)[1]["pages"], [2, 1])
        self.assertEqual(desk.evidence(self.home / "other")[1]["pages"], [1, 1])

    def test_transport(self):
        rows = mcp_pages.client()
        self.assertEqual(json.loads(rows[1]), read_page(B, 2, [B]))
        self.assertIn("PAGE_NOT_FOUND", rows[2])
        self.assertIn("validation", rows[3])
        self.assertIn("validation", rows[4])
        self.assertEqual(json.loads(rows[5])["page"], 1)
        self.assertEqual([c["id"] for c in lessons.stream()["calls"]], ["a", "b"])
        with self.assertRaises(ValueError):
            gateway.assemble([dict(choices=[dict(finish_reason="length")])])

    def test_clarification(self):
        self.assertEqual(lessons.clarify(), [["received", False], ["already-received", False]])
        task = dict(id="t", question="q", response=None)
        reply = dict(task="t", question="q", id="a", text="只核对导出")
        lessons.receive(task, reply)
        for field, error in [("question", "QUESTION_MISMATCH"), ("text", "RESPONSE_CONFLICT")]:
            with self.assertRaisesRegex(ValueError, error):
                lessons.receive(task, {**reply, field: "other"})
        self.assertEqual(task["response"]["text"], reply["text"])

    def test_tools_and_context(self):
        self.assertEqual(lessons.parameters()[:2], [{"documentId": B, "page": 2}]*2)
        self.assertFalse(lessons.skill(False)["hostReady"])
        self.assertTrue(lessons.skill(True)["hostReady"])
        self.assertIn("不含操作历史", lessons.experiment("hooks")["text"])
        self.assertIn("编辑需要联网", lessons.experiment("context")["original"]["text"])
        self.assertTrue(lessons.experiment("memory")[-1]["forgotten"])
        self.assertEqual(lessons.permission()["opened"], ["A"])
        self.assertEqual(lessons.experiment("budget")["steps"][-1], ["保存报告", False])
        self.assertEqual(lessons.batches(3000)["batches"], [3, 1])
        self.assertEqual(lessons.snapshots()["returns"], 5)
        short = self.home/"short.csv"
        text = (lessons.FIXTURES/"beta.csv").read_text()
        short.write_text(text.replace("observation,2026-10-31,206", ""))
        self.assertIsNone(lessons.snapshots(short)["returns"])
        with redirect_stdout(StringIO()) as output:
            retrieval.compare()
        self.assertIn("向量 第 3 页 0.586", output.getvalue())

    def test_batches_from_download(self):
        # 读者按初读路线跳过第 9 章，只拿到第 15 章的 CSV。
        workbench.run(self.home)
        store = Store(self.home)
        try:
            _, data, name = delivery.resource(store, "/api/artifacts/limits-csv")
        finally:
            store.db.close()
        csv = self.home / name
        csv.write_bytes(data)
        script = Path(__file__).resolve().parents[1] / "batches.py"
        command = [sys.executable, "-X", "utf8", str(script)]
        output = subprocess.check_output(command, cwd=self.home, encoding="utf-8")
        self.assertIn("每次多导出 4000 条，上限提高了 400%", output)
        self.assertIn("每周从 3 次减到 1 次，操作次数减少了 66.7%", output)
        csv.write_text("version,maxExportRows\nA,1000\nA,5000\n", encoding="utf-8-sig")
        result = subprocess.run(command, cwd=self.home, capture_output=True, encoding="utf-8")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("请核对", result.stderr)

    def test_bundle(self):
        desk.run(self.home)
        folder = self.home/"export"
        digest = bundle.export(self.home, folder)["manifestSha256"]
        self.assertTrue(bundle.verify(folder, digest)["verified"])
        (folder/"report.md").write_text("changed")
        with self.assertRaises(ValueError):
            bundle.verify(folder, digest)

    def test_recovery(self):
        with self.assertRaises(SystemExit) as error:
            workbench.run(self.home, interrupt=True)
        self.assertEqual(error.exception.code, 75)
        before = delivery.dossier(self.home)
        result = workbench.run(self.home, resume=True)
        self.assertEqual(result["status"], "completed")
        self.assertEqual(before, delivery.dossier(self.home))
        self.assertEqual(before["delivery"], "10/10")
        self.assertEqual(before["revision"], 1)
        self.assertTrue(before["delta"]["equal"])
        with self.assertRaises(ValueError):
            workbench.run(self.home, resume=True, live=True)

    def test_delivery_is_not_correctness(self):
        workbench.run(self.home, wrong=True)
        row = delivery.dossier(self.home)
        self.assertEqual(row["delivery"], "10/10")
        self.assertFalse(row["delta"]["equal"])

    def test_expired_lease_and_budget(self):
        old = Store(self.home, create=True, tool_limit=1)
        self.addCleanup(old.db.close)
        old.claim()
        with old.write():
            old.charge("toolCalls")
        current = Store(self.home)
        self.addCleanup(current.db.close)
        with self.assertRaises(Paused):
            current.claim()
        old.db.execute("UPDATE lease SET expires=0")
        current.claim()
        self.assertGreater(current.epoch, old.epoch)
        with self.assertRaises(Paused), old.write():
            old.record("late")
        with self.assertRaises(Paused), current.write():
            current.charge("toolCalls")
        current.cancel()
        with self.assertRaises(Paused), current.write():
            current.record("late")

    def test_denial_and_last_turn(self):
        result = workbench.run(self.home, grant=[A])
        self.assertIn("缺少授权", result["text"])
        run = workbench.run(self.home/"limited", model_limit=1)
        self.assertEqual(run["status"], "paused")
        s = Store(self.home/"limited")
        self.addCleanup(s.db.close)
        self.assertFalse(s.all("receipt"))

    def test_archive_and_denominators(self):
        self.assertEqual(len(replay.records()["records"]), 8)
        metrics = replay.batch()["baseline"]["metrics"]
        self.assertEqual(metrics["passAll"], dict(numerator=1, denominator=6))
        self.assertEqual(metrics["passCompleted"], dict(numerator=1, denominator=3))

    def test_mini(self):
        mini_agent.prepare(self.home)
        names = mini_agent.files(self.home)
        self.assertIn("读书会通知.md", names)
        def execute(tool, **args):
            return mini_agent.execute(self.home, dict(name=tool, args=args), names, lambda _: False)

        self.assertIn("不用自己带", execute("read_note", name=names[0])["text"])
        self.assertFalse(execute("save_draft", text="草稿")["saved"])
        self.assertFalse((self.home/"草稿").exists())
        notes = self.home/"资料"
        (notes/"过长.txt").write_bytes(b"a" * 24577)
        with self.assertRaises(ValueError):
            mini_agent.short_text(notes/"过长.txt")
        if __import__("os").name != "nt":
            (notes/"别名.md").symlink_to(self.home/"要求.md")
            self.assertNotIn("别名.md", mini_agent.files(self.home))
        self.assertIn("error", mini_agent.execute(self.home, dict(name="read_note", args={"name":"../要求.md"}),
                                                 names, lambda _: True))
        proposal = dict(text="", calls=[dict(name="save_draft", args={"text": "通知"}, id="save")])
        sequence = iter([proposal, proposal, dict(text="完成", calls=[])])
        mini_agent.ask(self.home, "保存", [], lambda *_: next(sequence), lambda _: True, lambda *_: None)
        self.assertEqual(len(list((self.home/"草稿").iterdir())), 1)

    def test_refresh_before_next_question(self):
        mini_agent.prepare(self.home)
        with patch.dict("os.environ", MY_AGENT_BASE_URL="http://localhost", MY_AGENT_MODEL="local",
                        MY_AGENT_API_KEY=""), patch("sys.stdin.isatty", return_value=True), \
             patch("builtins.input", side_effect=["带书吗", "/刷新", "带书吗", "/退出"]), \
             patch.object(mini_agent, "chat", return_value=dict(text="不用带", calls=[])) as chat, \
             redirect_stdout(StringIO()):
            mini_agent.interactive(self.home)
        self.assertEqual(chat.call_count, 2)
        self.assertEqual([m["role"] for m in chat.call_args.args[3]], ["system", "user"])

    def test_mock_http(self):
        # 用本机服务器逐轮检查工具调用与回执，请求都不离开本机。
        requests = []

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                requests.append(req)
                call = dict(id="id1", index=0, type="function",
                            function=dict(name="read_page", arguments=encode(dict(documentId=B, page=2))))
                first = len(requests) == 1
                result = dict(choices=[dict(delta=dict(tool_calls=[call]) if first else dict(content="已核对"),
                                            finish_reason="tool_calls" if first else "stop")])
                self.send_response(200)
                self.end_headers()
                if not req["stream"]:
                    self.wfile.write(encode(dict(choices=[dict(message=dict(content="不用带书", tool_calls=None),
                                                             finish_reason="stop")])).encode())
                    return
                self.wfile.write(("data: " + encode(result) + "\n\ndata: [DONE]\n\n").encode())

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
            thread.start()
            try:
                with patch.dict("os.environ", HARNESS_BASE_URL=f"http://127.0.0.1:{server.server_port}",
                                HARNESS_MODEL="local", HARNESS_API_KEY=""):
                    self.assertEqual(workbench.run(self.home, live=True)["text"], "已核对")
                reply = gateway.chat(f"http://127.0.0.1:{server.server_port}", "local", None,
                                     [], mini_agent.TOOLS, stream=False)
                self.assertEqual(reply["text"], "不用带书")
            finally:
                server.shutdown()
                thread.join()
        self.assertEqual(requests[1]["messages"][-1]["tool_call_id"], "id1")
        self.assertIn("PDF", requests[1]["messages"][-1]["content"])
