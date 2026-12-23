// 返回能否提交。job 是这一刻从数据库取出的行，ticket 来自领取时的回执。
export function canFinish(job, ticket, now) {
  return job.state === 'running' && now < job.until_ms
}
