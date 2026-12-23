// 两次申请都能看见余额 1。请让 read 只发生一次，仍允许两个任务同时启动。
export async function dispatch(limit, read) {
  let remaining = limit
  async function take(book) {
    if (remaining < 1) return
    await read(book)
    remaining--
  }
  await Promise.all([take('A'), take('B')])
  return remaining
}
