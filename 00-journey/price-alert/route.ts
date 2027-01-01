import { z } from "zod"
const text = z.string()
  .trim().min(1)
const Route =
  z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("direct"),
      answer: text
    }),
    z.strictObject({
      kind: z.literal("ask"),
      question: text
    }),
    z.strictObject({
      kind: z.literal("research"),
      need: text
    })
  ])
const payload = {
  kind: "direct",
  answer: "暂停交易"
}
const result =
  Route.safeParse(payload)
console.log(result.success)
