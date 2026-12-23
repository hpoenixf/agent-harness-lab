// 可选。只把示例手册和三个问题交给本机 Ollama，保留随书原件。
import { writeFile } from 'node:fs/promises';
import { manuals } from '../examples/research-workbench/fixtures/manuals.mjs';

const model = 'bge-m3:latest';
const pages = manuals['manual-b-v2'].pages;
const questions = ['PDF', '没网能改吗', '自动同步'];
const input = [...pages, ...questions];

async function local(path, options) {
  const res = await fetch('http://127.0.0.1:11434/api/' + path, {
    ...options, redirect: 'error'
  });
  if (!res.ok) throw new Error('本机 Ollama 请求失败，状态码 ' + res.status);
  return res.json();
}

const { models } = await local('tags');
const installed = models.find(item => item.name === model);
if (!installed) throw new Error('请先在本机运行 ollama pull bge-m3');
const { version } = await local('version');
const { embeddings } = await local('embed', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ model, input, truncate: false })
});

if (embeddings.length !== input.length) throw new Error('返回向量的数量不对');
const rows = input.map((text, i) => {
  const vector = embeddings[i];
  const length = Math.hypot(...vector);
  if (vector.length !== 1024 || !Number.isFinite(length) || length === 0) {
    throw new Error('请核对 BGE-M3 返回的向量');
  }
  return { text, vector: vector.map(x => x / length) };
});
const data = {
  model, digest: installed.digest, ollama: version, dimensions: 1024,
  pages: rows.slice(0, pages.length),
  questions: rows.slice(pages.length)
};
await writeFile(new URL('./vectors.local.json', import.meta.url), JSON.stringify(data) + '\n');
console.log('已生成 vectors.local.json，运行 node vector-lab/search.mjs --local 查看结果。');
