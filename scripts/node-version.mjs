// SQLite 无需实验参数的最低 22.x 版本。复现版本另见 .node-version。
export const SUPPORTED_NODE_RANGE = ">=22.13.0 <23 || >=23.4.0";

export function supportsNodeVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return false;
  const [, major, minor] = match.map(Number);
  return major > 23 || (major === 23 && minor >= 4) || (major === 22 && minor >= 13);
}

export function assertSupportedNode(version = process.version) {
  if (!supportsNodeVersion(version)) {
    throw new Error(`当前 Node.js ${version}。请使用 Node.js ${SUPPORTED_NODE_RANGE} 正式版，推荐 24 或 26 LTS。`);
  }
}
