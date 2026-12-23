"""第 4 章。兼容 Chat Completions 的请求和流式工具参数。"""
import json
import os
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener, ProxyHandler
from materials import encode


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def post(url, body, key=None):
    parsed = urlsplit(url)
    local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if (not parsed.hostname or parsed.username is not None or parsed.password is not None
            or not (parsed.scheme == "https" or (local and parsed.scheme == "http"))):
        raise ValueError("请用 HTTPS 或本机模型地址")
    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = "Bearer " + key
    request = Request(url, encode(body).encode(), headers)
    opener = build_opener(NoRedirect, ProxyHandler({}) if local else ProxyHandler())
    return opener.open(request, timeout=60)


def assemble(chunks):
    """按 index 合并交错片段，一整轮完成后才允许派发。"""
    calls, text, usage, model, finish = {}, [], {}, None, None
    for part in chunks:
        model = part.get("model") or model
        usage = part.get("usage") or usage
        for choice in part.get("choices", []):
            if choice.get("index", 0) != 0:
                continue
            if finish is not None:
                raise ValueError("结束标记之后仍有内容")
            delta = choice.get("delta", choice.get("message", {}))
            text.append(delta.get("content") or "")
            for i, piece in enumerate(delta.get("tool_calls") or []):
                index = piece["index"] if "delta" in choice else i
                if type(index) is not int or not 0 <= index < 8:
                    raise ValueError("工具位置无效")
                call = calls.setdefault(index, {"id": "", "name": "", "arguments": ""})
                call["id"] += piece.get("id") or ""
                for key in ("name", "arguments"):
                    call[key] += piece.get("function", {}).get(key) or ""
            finish = choice.get("finish_reason")
    if finish != ("tool_calls" if calls else "stop"):
        raise ValueError("模型答复不完整，本轮不派发工具")
    result = []
    for index in sorted(calls):
        call = calls[index]
        if not call["id"] or not call["name"] or any(c["id"] == call["id"] for c in result):
            raise ValueError("工具请求编号重复或不完整")
        args = json.loads(call["arguments"])
        if not isinstance(args, dict):
            raise ValueError("需要 JSON 对象")
        result.append(dict(id=call["id"], name=call["name"], args=args))
    return dict(text="".join(text), calls=result, model=model, usage=usage)


def events(response):
    for line in response:
        if not line.startswith(b"data:"):
            continue
        data = line[5:].strip()
        if data == b"[DONE]":
            break
        if data:
            yield json.loads(data)


def chat(base, model, key, messages, tools, stream=True):
    if not base or not model:
        raise ValueError("请指定服务地址与模型")
    body = dict(model=model, messages=messages, tools=tools, stream=stream)
    if urlsplit(base).hostname == "api.deepseek.com":
        body["thinking"] = {"type": "disabled"}
    with post(base.rstrip("/") + "/chat/completions", body, key) as response:
        return assemble(events(response) if stream else [json.load(response)])


def configured(messages, tools):
    return chat(os.getenv("HARNESS_BASE_URL"), os.getenv("HARNESS_MODEL"),
                os.getenv("HARNESS_API_KEY"), messages, tools)


def assistant(turn):
    message = dict(role="assistant", content=turn["text"] or None)
    if turn["calls"]:
        message["tool_calls"] = [
            dict(type="function", id=c["id"], function=dict(name=c["name"], arguments=encode(c["args"])))
            for c in turn["calls"]]
    return message


def tool(name, description, properties):
    schema = dict(type="object", properties=properties, required=list(properties), additionalProperties=False)
    return dict(type="function", function=dict(name=name, description=description, parameters=schema))
