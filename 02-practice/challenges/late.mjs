// 两次点击的先后已知，返回顺序未知。旧请求成功或失败都可能改写屏幕。
export function viewer(show) {
  return async function open(request) {
    try {
      const title = await request
      show(title)
    } catch {
      show('加载失败')
    }
  }
}
