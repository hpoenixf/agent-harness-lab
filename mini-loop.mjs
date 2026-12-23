import { documents } from "./examples/document-desk/src/desk.mjs";

const task = "新版导出的 PDF 里有修改记录吗？";
const order = [1, 2];

function mockModel(question, results) {
  if (question !== task) throw new Error("只模拟这道题");
  const last = results.at(-1);
  if (last && last.text.includes("不含操作历史")) {
    const source = "第 " + last.page + " 页";
    return { answer: "没有。依据是" + source + "：" + last.text };
  }
  const page = order[results.length];
  if (page === undefined) return { answer: "还不能确认。" };
  return { tool: "read", page };
}

function read(page) {
  const pages = documents["manual-b-v2"].pages;
  if (!Number.isInteger(page) || page < 1 || page > pages.length) {
    throw new Error("页码无效");
  }
  return { page, text: pages[page - 1] };
}

function ask(question) {
  const results = [];
  const maxCalls = 3;
  for (let round = 1; round <= maxCalls; round++) {
    const next = mockModel(question, results);
    if (next.answer) return next.answer;
    if (next.tool !== "read") throw new Error("只允许读页");
    if (round === maxCalls) {
      return "模型调用次数已用完，未读第 " + next.page + " 页。";
    }
    const result = read(next.page);
    console.log("第", round, "轮读到", result.text);
    results.push(result);
  }
}

console.log(ask(task));
