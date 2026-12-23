import { question, desk } from './material.mjs'
import { review } from './review.mjs'
import { clock } from './rules.mjs'

function display(minutes) {
  // 时和分各占两位，不够就补零
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}
export function firstFree(last) {
  const check = last.findings.find(
    (finding) => finding.name === '设备检查'
  )
  if (!check?.overlap) return null
  const hours = last.findings.find(
    (finding) => finding.name === '开放时间'
  )
  const prep = clock(last.question.start) - hours.start
  const next = check.end + prep
  return next < 1440 ? { start: display(next) } : null
}
export async function advise(
  request,
  propose = firstFree,
  library = desk,
  maxDelay = 30
) {
  const original = review(request, library)
  const record = { original, attempts: [] }
  const stop = (reason) => ({ ...record, reason })
  if (original.status !== 'conflict')
    return stop('原方案无需调整或资料不足')
  if (
    !original.findings.find((finding) => finding.name === '座位')
      ?.ok
  )
    return stop('改时间解决不了座位问题')
  if (!Number.isSafeInteger(maxDelay) || maxDelay < 0)
    throw Error('推迟上限有误')
  const seen = new Set([request.start])
  const start = clock(request.start)
  const end = clock(request.end)
  let last = original
  for (let attempt = 0; attempt < 3; attempt++) {
    const idea = await propose(structuredClone(last))
    if (idea == null) return stop('没有新建议')
    if (
      typeof idea !== 'object' ||
      Object.keys(idea).length !== 1 ||
      !Object.hasOwn(idea, 'start')
    )
      return stop('只接受开场时间')
    const candidate = idea.start
    let minutes
    try {
      minutes = clock(candidate)
    } catch {
      return stop('时间格式有误')
    }
    if (seen.has(candidate)) return stop('提议重复')
    if (
      minutes <= start ||
      minutes > start + maxDelay ||
      minutes >= end
    )
      return stop('超出可调整范围')
    seen.add(candidate)
    last = review({ ...request, start: candidate }, library)
    record.attempts.push(last)
    if (last.status === 'check_booking')
      return stop('请向场馆核实本方案')
    if (last.status === 'incomplete') return stop('资料不足')
  }
  return stop('已试三次')
}
if (import.meta.main) {
  const { original, attempts, reason } = await advise(question)
  for (const report of [original, ...attempts])
    console.log(report.question.start, report.status)
  console.log(reason)
}
