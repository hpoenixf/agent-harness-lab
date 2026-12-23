"""同一阅读页，同一组 HTTP 检查。正文与附件分别登记，按内容摘要校验。"""
import html
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from threading import Thread
from urllib.parse import parse_qs, unquote, urlsplit
from urllib.request import urlopen

from materials import WORK, encode, sha
from store import Store


def attachments(body, values):
    yield "report-md", "comparison.md", "text/markdown", body
    yield "report-html", "comparison.html", "text/html", (
        '<!doctype html><meta charset="utf-8"><pre style="white-space:pre-wrap">' + html.escape(body) + "</pre>")
    if values:
        a, b = values["before"], values["after"]
        yield "limits-csv", "limits.csv", "text/csv", f"version,maxExportRows\nA,{a}\nB,{b}\n"
        chart = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 150">']
        for i, value in enumerate([a, b]):
            y = 16 + i * 62
            chart.append(f'<rect x="35" y="{y}" width="{240 * value / max(a,b)}" height="30" fill="#327269"/>')
            chart.append(f'<text x="8" y="{y+21}">{"AB"[i]}</text><text x="285" y="{y+21}">{value}</text>')
        yield "limits-chart", "limits.svg", "image/svg+xml", "".join(chart) + "</svg>"


def publish(store, body, ids):
    revisions = store.all("publication")
    revision = len(revisions) + 1
    citations, files = [], []
    for number, sid in enumerate(ids, 1):
        row = store.get("source", sid)
        if not row or row["documentId"] not in store.get("run")["grant"]:
            raise PermissionError("不能引用未读或未获授权的资料")
        citations.append(dict(number=number, source={k: v for k, v in row.items() if k != "text"},
                              status="available"))
    for key, filename, mime, text in attachments(body, store.get("calculation")):
        aid = f"{key}-r{revision}" if revision > 1 else key
        data = text.encode()
        meta = dict(id=aid, filename=filename, mediaType=mime, size=len(data), sha256=sha(data))
        store.put("artifact", dict(meta=meta, text=text), aid)
        files.append(dict(status="available", artifact=meta))
    report = dict(id="comparison", revision=revision, status="saved", body=body,
                  citations=citations, attachments=files)
    store.put("publication", report, str(revision))
    return dict(id="comparison", revision=revision, status="saved")


def resource(store, uri):
    url = urlsplit(uri)
    if url.path == "/":
        return "text/html", (WORK / "web/reader.html").read_bytes(), None
    reports = store.all("publication")
    if url.path == "/api/publications":
        value = [dict(id=r["id"], revision=r["revision"]) for r in reports[-1:]]
    elif url.path == "/api/publications/comparison":
        rev = parse_qs(url.query).get("revision", [str(len(reports))])[0]
        value = store.get("publication", rev)
    elif url.path.startswith("/api/sources/"):
        value = store.get("source", unquote(url.path[13:]))
        if value and (value["documentId"] not in store.get("run")["grant"]
                      or sha(value["text"].encode()) != value["hash"]):
            value = None
    elif url.path.startswith("/api/artifacts/"):
        row = store.get("artifact", unquote(url.path[15:]))
        if row and sha(row["text"].encode()) == row["meta"]["sha256"]:
            return row["meta"]["mediaType"], row["text"].encode(), row["meta"]["filename"]
        value = None
    else:
        value = None
    return ("application/json", encode(value).encode(), None) if value is not None else None


def reader(directory, port=0):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            store = Store(directory)
            try:
                item = resource(store, self.path)
            finally:
                store.db.close()
            if not item:
                self.send_error(404)
                return
            mime, data, name = item
            self.send_response(200)
            self.send_header("Content-Type", mime + "; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; "
                             "script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
            if name:
                self.send_header("Content-Disposition", f'attachment; filename="{name}"')
            self.end_headers()
            self.wfile.write(data)

    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


def evaluate(directory):
    checks = []
    with reader(directory) as server:
        thread = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        thread.start()

        def check(path, verify):
            try:
                with urlopen(f"http://127.0.0.1:{server.server_port}/api/" + path, timeout=4) as r:
                    data = r.read()
                passed = verify(data)
            except (OSError, ValueError, KeyError):
                passed = False
            checks.append(dict(path=path, status="passed" if passed else "failed"))

        try:
            store = Store(directory)
            reports = store.all("publication")
            store.db.close()
            check("publications", lambda data: bool(json.loads(data)))
            if reports:
                report = reports[-1]
                check("publications/comparison", lambda data: json.loads(data) == report)
                for item in report["citations"]:
                    src = item["source"]
                    check("sources/" + src["id"], lambda data: sha(json.loads(data)["text"].encode()) == src["hash"])
                for item in report["attachments"]:
                    meta = item["artifact"]
                    check("artifacts/" + meta["id"], lambda data: sha(data) == meta["sha256"])
        finally:
            server.shutdown()
            thread.join()
    return dict(checks=checks, semantic={"status": "unreviewed"})


def dossier(directory):
    store = Store(directory)
    try:
        reports = store.all("publication")
        if not reports or len(reports[-1]["citations"]) != 4 or store.get("run")["live"]:
            raise ValueError("请先运行固定演示 demo 或 wrong，再核对这份四条引用的报告")
        report = reports[-1]
        values = []
        for i in (1, 3):
            row = store.get("source", report["citations"][i]["source"]["id"])
            values.append(int(re.search(r"最多导出 (\d+) 条", row["text"])[1]))
        expected = values[1] - values[0]
        written = int(re.search(r"增加 (\d+) 条", report["body"])[1])
        checks = evaluate(directory)["checks"]
        return dict(run=store.get("run")["id"], revision=report["revision"],
                    delivery=f"{sum(c['status'] == 'passed' for c in checks)}/{len(checks)}",
                    delta=dict(expected=expected, written=written, equal=expected == written))
    finally:
        store.db.close()
