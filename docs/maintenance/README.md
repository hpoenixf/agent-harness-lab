# 开发与维护

[自动检查配置](../../.github/workflows/check.yml) · [Node 固定版本](../../.node-version) · [Dockerfile](../../Dockerfile) · [许可](../../LICENSE) · [第三方声明](../../THIRD_PARTY_NOTICES.md)

## 自动检查

在仓库根目录按改动范围选择回归命令。

第一卷使用带内置 SQLite 的 Node.js。仓库固定版本见 `.node-version`，使用 fnm 可运行 `fnm install`、`fnm use`。第二卷用 Node.js 24.2+ 的 24.x 或 26.x。MCP 需先[安装依赖](../../01-intro/README.md#mcp)。

```sh
node --test test/node-version.test.mjs
node --test test/*.test.mjs examples/document-desk/test/*.test.mjs examples/research-workbench/test/*.test.mjs
npm run test:my-agent
npm run test:practice
python3 -m unittest discover -s python -v
```

## 用 Docker 复现工作台的离线演示

```sh
docker build -t agent-harness-lab .
docker run --rm agent-harness-lab
```

## 维护范围与节奏

Lab 维护教学代码、合成资料和可复现实验。新增练习请写明从哪里运行、应看到什么、改哪个条件会出现不同结果。按书稿定版、复现问题和研究结果集中更新，及时处理安全及兼容性问题。改动书中命令或路径时保留旧版入口并交代差异。真实业务由对应产品仓库维护。仓库许可不包括独立书稿。

[返回 Lab 首页](../../README.md)
