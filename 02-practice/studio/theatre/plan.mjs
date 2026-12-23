import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { question } from './material.mjs'
import { save } from '../01.mjs'
import { review } from './review.mjs'
import { clock } from './rules.mjs'

function stamp(value) {
  if (value < 0 || value >= 1440)
    return value + ' 分钟（从当天零时起）'
  return [Math.floor(value / 60), value % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}
export function describe(report) {
  const request = report.question
  const lines = [
    request.hall +
      '　' +
      request.date +
      '　' +
      request.start +
      ' 至 ' +
      request.end,
    '正式排练 ' +
      (clock(request.end) - clock(request.start)) +
      ' 分钟。',
    '共 ' +
      request.total +
      ' 人，其中 ' +
      request.wheelchair +
      ' 人使用轮椅位。',
  ]
  if (report.edition)
    lines.push(
      '活动日适用 ' +
        report.edition.id +
        '，从 ' +
        report.edition.from +
        ' 起，至 ' +
        report.edition.until +
        ' 前。'
    )
  for (const finding of report.findings) {
    if (finding.name === '座位') {
      lines.push(
        (finding.left === null
          ? '所需轮椅位超过上限 ' + finding.max + ' 个。'
          : '可放普通椅 ' +
            finding.left +
            ' 把，需要 ' +
            finding.required +
            ' 把。') +
          '[' +
          finding.source +
          ']'
      )
    }
    if (finding.name === '开放时间')
      lines.push(
        '连同准备和整理需要 ' +
          stamp(finding.start) +
          ' 至 ' +
          stamp(finding.end) +
          (finding.ok ? '，在开放时间内。' : '，超出开放时间。') +
          '[' +
          finding.source +
          ']'
      )
    if (finding.name === '设备检查')
      lines.push(
        '与设备检查重叠 ' +
          finding.overlap +
          ' 分钟。[' +
          finding.also +
          '][' +
          finding.source +
          ']'
      )
  }
  if (report.status === 'incomplete')
    lines.push('尚未核完。' + report.reason + '。')
  else if (report.status === 'conflict')
    lines.push(
      '当前安排有冲突，请核对' +
        report.findings
          .filter((finding) => !finding.ok)
          .map((finding) => finding.name)
          .join('、') +
        '。'
    )
  else if (report.status === 'check_booking')
    lines.push('已列条件没有冲突，仍须向场馆确认档期。')
  else throw Error('未知结果')
  lines.push(report.availability + '。')
  report.sources.forEach((source, index) =>
    lines.push(
      '[' +
        (index + 1) +
        '] ' +
        source.id +
        ' 第 ' +
        source.page +
        ' 页　' +
        source.text
    )
  )
  return lines.join('\n')
}
export function make(request) {
  const report = review(request)
  return { ...report, body: describe(report) }
}
if (import.meta.main) {
  const [mode, id = 'rehearsal', start = question.start] =
    process.argv.slice(2)
  const root = '.runs/theatre'
  if (!/^[a-z][a-z0-9-]{0,50}$/.test(id)) throw Error('bad id')
  if (mode === 'open')
    console.log(
      JSON.parse(readFileSync(join(root, id + '.json'))).body
    )
  else if (mode === 'new') {
    const result = make({ ...question, start })
    save(root, id, result)
    console.log(result.body)
  } else throw Error('用 new 新建或 open 查看')
}
