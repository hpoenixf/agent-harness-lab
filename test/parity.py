"""运行前在 examples/read-page-mcp 目录安装锁定依赖。"""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
import bundle
import desk
import mcp_pages
import replay


def run(*args):
    return subprocess.check_output(args, cwd=ROOT, encoding="utf-8", env=dict(os.environ, PYTHON=sys.executable))


def js(tool, *args):
    return json.loads(run("node", f"examples/replay-lab/{tool}.mjs", *args))


class Parity(unittest.TestCase):
    def test_report(self):
        with TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            py, node = root/"py", root/"js"
            desk.run(py)
            run("node", "examples/document-desk/src/demo.mjs", "--state", node)
            # 第 3、5、20 章要能沿同一组请求、派发和回执倒查引用。
            def trace(folder):
                events = [json.loads(line) for line in (folder/"run.jsonl").read_text(encoding="utf-8").splitlines()]
                return [(e["type"], e.get("runId"), e.get("response"), e.get("call"), e.get("callId"))
                        for e in events if e["type"] in {"run_created", "model_returned", "tool_dispatched", "tool_returned"}]

            self.assertEqual(trace(py), trace(node))
            self.assertEqual((py/desk.REPORT).read_bytes(), (node/desk.REPORT).read_bytes())
            self.assertEqual(js("score", "report", node/desk.REPORT)["comparison"],
                             replay.replay(py/desk.REPORT)["comparison"])
            package = root/"to-py"
            digest = js("bundle", "export", node, package)["manifestSha256"]
            self.assertTrue(bundle.verify(package, digest)["verified"])
            package = root/"to-js"
            digest = bundle.export(py, package)["manifestSha256"]
            self.assertTrue(js("bundle", "verify", package, digest)["verified"])

    def test_scores(self):
        self.assertEqual(js("records"), replay.records())
        batch = js("score", "batch")
        for key, row in replay.batch().items():
            for field in ("cases", "metrics"):
                self.assertEqual(batch[key][field], row[field])

    def test_search(self):
        actual = run(sys.executable, "python/lab.py", "vectors")
        expected = run("node", "vector-lab/search.mjs")
        self.assertEqual(actual.strip(), expected.split("\n\n", 1)[1].replace("\n\n", "\n").strip())

    def test_mcp(self):
        py = mcp_pages.client()
        node = mcp_pages.client(["node", "examples/read-page-mcp/server.mjs"])
        for index in (0, 1, 5):
            self.assertEqual(json.loads(py[index]), json.loads(node[index]))
        run("node", "examples/read-page-mcp/client.mjs", "--python")


if __name__ == "__main__":
    unittest.main()
