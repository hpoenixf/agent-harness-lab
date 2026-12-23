export function clock(value) {
  if (
    typeof value !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    throw Error('时间须写为 HH:MM')
  }
  const [hour, minute] = value.split(':')
  return Number(hour) * 60 + Number(minute)
}
export function validDay(value) {
  if (typeof value !== 'string' || !/^2026-\d\d-\d\d$/.test(value))
    return false
  // 用 UTC 零点核对日期
  const date = new Date(value + 'T00:00:00Z')
  return (
    !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value
  )
}
export function validate(request, hall) {
  if (!request || request.hall !== hall || !validDay(request.date))
    throw Error('请核对场地和活动日')
  if (clock(request.start) >= clock(request.end))
    throw Error('限同日，结束应晚于开始')
  if (
    ![request.total, request.wheelchair].every(
      Number.isSafeInteger
    ) ||
    request.total <= 0 ||
    request.wheelchair < 0 ||
    request.wheelchair > request.total
  )
    throw Error('请核对总人数和轮椅位')
}
export function seats(text, request) {
  // String.raw 保留反斜杠
  const match = new RegExp(
    String.raw`^小厅有普通椅 (\d{1,3}) 把。` +
      String.raw`每设 1 个轮椅位撤 (\d{1,2}) 把普通椅` +
      String.raw`，最多设 (\d{1,2}) 个轮椅位。$`
  ).exec(text)
  if (!match) return null
  const chairs = Number(match[1])
  const remove = Number(match[2])
  const max = Number(match[3])
  if (!chairs || !remove || max * remove > chairs) return null
  const required = request.total - request.wheelchair
  if (request.wheelchair > max)
    return { chairs, remove, max, required, left: null, ok: false }
  const left = chairs - request.wheelchair * remove
  return {
    chairs,
    remove,
    max,
    required,
    left,
    ok: required <= left,
  }
}
function pair(startTime, endTime) {
  try {
    return [clock(startTime), clock(endTime)]
  } catch {
    return [0, 0]
  }
}
export function hours(text, request) {
  const match = new RegExp(
    String.raw`^每日开放 (\d\d:\d\d) 至 (\d\d:\d\d)。` +
      String.raw`活动前另留 (\d{1,2}) 分钟准备` +
      String.raw`，活动后另留 (\d{1,2}) 分钟整理。$`
  ).exec(text)
  if (!match) return null
  const [open, close] = pair(match[1], match[2])
  if (open >= close) return null
  const start = clock(request.start) - Number(match[3])
  const end = clock(request.end) + Number(match[4])
  return {
    open,
    close,
    start,
    end,
    ok: start >= open && end <= close,
  }
}
export function maintenance(text, slot) {
  const match = new RegExp(
    String.raw`^设备检查占用 (\d\d:\d\d) 至 (\d\d:\d\d)。` +
      String.raw`此表仅列设备检查，不含预约记录。$`
  ).exec(text)
  if (!match) return null
  const [start, end] = pair(match[1], match[2])
  if (start >= end) return null
  const overlap = Math.max(
    0,
    Math.min(slot.end, end) - Math.max(slot.start, start)
  )
  return { start, end, overlap, ok: overlap === 0 }
}
