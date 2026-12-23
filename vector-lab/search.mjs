import { readFile } from 'node:fs/promises';
import { manuals } from '../examples/research-workbench/fixtures/manuals.mjs';
import { retrieveDocuments } from '../examples/research-workbench/src/context.mjs';
import { rank } from './rank.mjs';

const file = process.argv.includes('--local') ? 'vectors.local.json' : 'vectors.json';
const data = JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const id = 'manual-b-v2';
const { pages, questions, dimensions } = data;
if (pages.length !== manuals[id].pages.length ||
    pages.some((row, i) => row.text !== manuals[id].pages[i])) {
  throw new Error('向量对应的原文与当前手册不一致，请重新生成并使用 --local。');
}
for (const { vector } of [...pages, ...questions]) {
  if (vector.length !== dimensions || !vector.every(Number.isFinite) ||
      Math.abs(Math.hypot(...vector) - 1) > 1e-6) {
    throw new Error('请检查向量的维度和长度。');
  }
}

console.log(file, data.model, dimensions, '维');
for (const { text, vector } of questions) {
  const hits = retrieveDocuments({
    documents: manuals, documentIds: [id], query: text, limit: 2
  });
  console.log('\n提问', text);
  console.log('关键词', hits.map(hit => '第 ' + hit.page + ' 页').join('、') || '无结果');
  for (const hit of rank(vector, pages)) {
    console.log('向量', '第 ' + hit.page + ' 页', hit.score.toFixed(3), pages[hit.page - 1].text);
  }
}
