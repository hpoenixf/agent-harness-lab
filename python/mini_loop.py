"""第 3.4 节。只改 order 和 max_calls 就能看到四种结果。"""
from materials import B, read_page

task = "新版导出的 PDF 里有修改记录吗？"
order = [1, 2]


def mock_model(question, results):
    if question != task:
        raise ValueError("只模拟这道题")
    if results and "不含操作历史" in results[-1]["text"]:
        last = results[-1]
        return {"answer": f"没有。依据是第 {last['page']} 页：{last['text']}"}
    if len(results) == len(order):
        return {"answer": "还不能确认。"}
    return {"tool": "read", "page": order[len(results)]}


def ask(question, max_calls=3):
    results = []
    for turn in range(1, max_calls + 1):
        proposal = mock_model(question, results)
        if "answer" in proposal:
            return proposal["answer"]
        if proposal["tool"] != "read":
            raise ValueError("只允许读页")
        if turn == max_calls:
            return f"模型调用次数已用完，未读第 {proposal['page']} 页。"
        row = read_page(B, proposal["page"], [B])
        print("第", turn, "轮读到", row["text"])
        results.append(row)


if __name__ == "__main__":
    print(ask(task))
