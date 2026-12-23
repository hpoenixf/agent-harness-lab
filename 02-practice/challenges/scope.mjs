// 只获准读迁移记录 move。服务还认识另一个主题，但本次没有授权。
export function handle(call, read) {
  if (call.name !== 'read_note') return '工具不符'
  return read(call.arguments.topic)
}
