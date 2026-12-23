import { z } from "zod";

const pageNumber = z.union([
  z.number(),
  z.string().trim().regex(/^[0-9]+$/).transform(Number)
]).pipe(z.int().positive());

const readArgs = z.object({
  documentId: z.enum(["manual-a-v1", "manual-b-v2"]),
  page: pageNumber
});

const manual = { documentId: "manual-b-v2" };
for (const args of [
  { ...manual, page: 2 },
  { ...manual, page: "2", note: "核对修改记录" },
  { ...manual, pages: 2 },
  { ...manual, page: "3到5" },
  { ...manual, page: 0 }
]) {
  const result = readArgs.safeParse(args);
  if (result.success) console.log(result.data);
  else if (result.error.issues[0].path[0] === "documentId") {
    console.log("请从目录中选择手册编号");
  } else {
    console.log("请提供 page，填从 1 开始的单个整数");
  }
}
