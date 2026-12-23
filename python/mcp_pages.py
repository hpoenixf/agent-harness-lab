"""第 6 章。MCP 2026-07-28 的 stdio 教学子集，只实现列工具和读页。"""
import json
import subprocess
import sys
from pathlib import Path
from materials import A, B, READ_SCHEMA, encode, read_page

VERSION = "2026-07-28"
PREFIX = "io.modelcontextprotocol/"
META = {PREFIX + "protocolVersion": VERSION, PREFIX + "clientInfo": {"name": "lab", "version": "1.0.0"},
        PREFIX + "clientCapabilities": {}}
TOOL = dict(name="read_page", description="读取合成手册的一页原文。", inputSchema=READ_SCHEMA,
            annotations={"readOnlyHint": True})


def reply(request):
    msg = dict(jsonrpc="2.0", id=request.get("id"))
    params = request.get("params", {})
    method = request.get("method")
    if params.get("_meta", {}).get(PREFIX + "protocolVersion") != VERSION:
        return dict(msg, error=dict(code=-32602, message="请使用 " + VERSION))
    if method == "server/discover":
        result = dict(supportedVersions=[VERSION], capabilities={"tools": {}}, ttlMs=0, cacheScope="private")
    elif method == "tools/list":
        result = dict(tools=[TOOL], ttlMs=0, cacheScope="private")
    elif method == "tools/call":
        if params.get("name") != TOOL["name"]:
            return dict(msg, error=dict(code=-32602, message="Unknown tool"))
        args = params.get("arguments")
        try:
            if not isinstance(args, dict) or set(args) != {"documentId", "page"}:
                raise ValueError("字段不符合规则")
            if args["documentId"] not in (A, B) or type(args["page"]) is not int or args["page"] < 1:
                raise ValueError("参数无效")
            print("read_page", args["documentId"], "page=" + str(args["page"]), file=sys.stderr)
            data = read_page(**args, grant=(A, B))
            result = dict(structuredContent=data, content=[dict(type="text", text=encode(data))])
        except (PermissionError, ValueError, TypeError, IndexError) as error:
            text = str(error) if isinstance(error, IndexError) else "Input validation error"
            result = dict(isError=True, content=[dict(type="text", text=text)])
    else:
        return dict(msg, error=dict(code=-32601, message="Method not found"))
    result.update(resultType="complete", _meta={PREFIX + "serverInfo": {"name": "python-pages", "version": "1.0.0"}})
    return dict(msg, result=result)


def serve():
    for line in sys.stdin:
        try:
            message = json.loads(line)
            if "id" not in message:
                continue
            response = reply(message)
        except (ValueError, TypeError, AttributeError):
            response = dict(jsonrpc="2.0", id=None, error=dict(code=-32600, message="Invalid request"))
        print(encode(response), flush=True)


def client(command=None):
    command = command or [sys.executable, "-X", "utf8", str(Path(__file__).resolve())]
    probes = [("server/discover", {}), ("tools/list", {})]
    for doc, page in [(A, 2), (B, 2), (B, 99), (B, 0), ("C", 1), (A, 1)]:
        probes.append(("tools/call", dict(name="read_page", arguments=dict(documentId=doc, page=page))))
    messages = [dict(jsonrpc="2.0", id=i, method=m, params=dict(p, _meta=META))
                for i, (m, p) in enumerate(probes)]
    data = "".join(encode(m) + "\n" for m in messages)
    done = subprocess.run(command, input=data, capture_output=True, encoding="utf-8", check=True, timeout=12)
    replies = {m["id"]: m["result"] for m in map(json.loads, done.stdout.splitlines())}
    if len(replies) != len(messages) or VERSION not in replies[0]["supportedVersions"] or replies[1]["tools"][0]["name"] != "read_page":
        raise ValueError("请检查工具清单和请求编号")
    return [replies[i]["content"][0]["text"] for i in range(2, len(messages))]


if __name__ == "__main__":
    serve()
