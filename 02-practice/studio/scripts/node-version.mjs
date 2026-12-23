export const SUPPORTED_NODE_RANGE = '>=24.2.0 <25 || >=26.0.0 <27'

export function supportsNodeVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!match) return false
  const [, major, minor] = match.map(Number)
  return (major === 24 && minor >= 2) || major === 26
}

export function assertSupportedNode(version = process.version) {
  if (!supportsNodeVersion(version)) {
    throw new Error(
      `当前 Node.js 为 ${version}，本卷示例支持 ${SUPPORTED_NODE_RANGE}。` +
        '新安装建议选 Node.js 24 或 26 的长期支持版。'
    )
  }
}
