import { desk, question } from './material.mjs'
import {
  validate,
  validDay,
  seats,
  hours,
  maintenance,
} from './rules.mjs'
export function review(request, library = desk, budget = 4) {
  validate(request, library.hall)
  if (!Number.isSafeInteger(budget) || budget < 0)
    throw Error('请核对预算')
  const data = {
    question: structuredClone(request),
    sources: [],
    findings: [],
    availability: '未查询预约',
  }
  const incomplete = (reason) => ({
    ...data,
    status: 'incomplete',
    reason,
  })
  if (
    !library.editions.every(
      (edition) =>
        validDay(edition.from) &&
        validDay(edition.until) &&
        edition.from < edition.until
    )
  ) {
    return incomplete('版本日期有误')
  }
  const choices = library.editions.filter(
    (edition) =>
      edition.from <= request.date && request.date < edition.until
  )
  if (choices.length !== 1)
    return incomplete(choices.length ? '版本重叠' : '没有适用版本')
  const edition = { ...choices[0] }
  data.edition = edition
  function take(id, page, text) {
    if (
      data.sources.length >= budget ||
      typeof text !== 'string' ||
      !text
    )
      return null
    data.sources.push({ id, page, text })
    return data.sources.length
  }
  function page(pageNumber) {
    if (data.sources.length >= budget) return null
    return take(
      edition.id,
      pageNumber,
      library.pages[edition.id]?.[pageNumber - 1]
    )
  }
  const text = (pageNumber) => data.sources[pageNumber - 1].text
  const missing = (what) =>
    incomplete(data.sources.length >= budget ? '额度用完' : what)
  const index = page(1)
  if (!index) return missing('找不到目录')
  const ref =
    /座位见第 ([1-9]\d*) 页，使用时间见第 ([1-9]\d*) 页。$/.exec(
      text(index)
    )
  if (!ref || ref[1] === ref[2])
    return incomplete('无法区分两条目录')
  const chairRef = page(Number(ref[1]))
  if (!chairRef) return missing('缺少座位页')
  const capacity = seats(text(chairRef), request)
  if (!capacity) return incomplete('座位条款待核')
  data.findings.push({
    name: '座位',
    source: chairRef,
    ...capacity,
  })
  const hourRef = page(Number(ref[2]))
  if (!hourRef) return missing('缺少时间页')
  const slot = hours(text(hourRef), request)
  if (!slot) return incomplete('开放条款待核')
  data.findings.push({ name: '开放时间', source: hourRef, ...slot })
  if (data.sources.length >= budget) return incomplete('额度用完')
  const note = library.schedule
  if (
    !note ||
    note.hall !== request.hall ||
    note.date !== request.date ||
    !note.id
  ) {
    return incomplete('没有当天该厅的设备通知')
  }
  const notice = take(note.id, 1, note.text)
  if (!notice) return missing('缺少通知正文')
  data.sources[notice - 1].date = note.date
  data.sources[notice - 1].hall = note.hall
  const conflict = maintenance(text(notice), slot)
  if (!conflict) return incomplete('通知时段待核')
  data.findings.push({
    name: '设备检查',
    source: notice,
    also: hourRef,
    ...conflict,
  })
  return {
    ...data,
    status: data.findings.every((finding) => finding.ok)
      ? 'check_booking'
      : 'conflict',
  }
}
if (import.meta.main)
  console.log(JSON.stringify(review(question), null, 2))
