import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, open, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

async function folder(path) {
  try { await mkdir(path, { mode: 0o700 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  if (!(await lstat(path)).isDirectory()) throw new Error('请使用普通文件夹，不能使用符号链接。');
}

export async function prepare(home) {
  await folder(home);
  const notes = join(home, '资料');
  await folder(notes);
  for (const [dir, name] of [[home, '要求.md'], [notes, '读书会通知.md']]) {
    if (dir === notes && (await readdir(notes)).some(file => !file.startsWith('.'))) continue;
    try {
      await copyFile(new URL('./sample/' + name, import.meta.url), join(dir, name), constants.COPYFILE_EXCL);
    } catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}

// 只处理小型、独立的文本文件。资料和草稿分开放。
async function shortText(path) {
  if (!(await lstat(path)).isFile()) throw new Error('只能查阅普通文件。');
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > 24 * 1024) throw new Error('请使用不超过 24 KB 的短文档。');
    return await file.readFile('utf8');
  } finally { await file.close(); }
}

export async function workspace(home) {
  const notes = join(home, '资料');
  for (const dir of [home, notes]) {
    if (!(await lstat(dir)).isDirectory()) throw new Error('请检查个人资料目录。');
  }
  const files = (await readdir(notes, { withFileTypes: true }))
    .filter(f => f.isFile() && !/^[.]|[\x00-\x1f\x7f]/.test(f.name) && /\.(md|txt)$/i.test(f.name))
    .map(f => f.name).sort();
  const instructions = await shortText(join(home, '要求.md'));
  return { home, notes, files, instructions };
}

// 每个工具同时给出用途、参数和宿主实际执行的函数。
export const tools = [
  {
    name: 'read_note',
    description: '按资料清单中的完整文件名读取一份通知或笔记，返回文件名和正文。',
    input: { name: { type: 'string', description: '清单里的文件名，含后缀' } },
    async run({ name }, { notes, files }) {
      if (!files.includes(name)) return { error: '请从资料清单选择文件。' };
      if (!(await lstat(notes)).isDirectory()) return { error: '资料目录已变动。' };
      return { name, text: await shortText(join(notes, name)) };
    },
  },
  {
    name: 'save_draft',
    description: '用户要求保存时，把拟好的草稿交给用户确认。只能在本机新建草稿，不发送。',
    input: { text: { type: 'string', description: '完整的草稿正文' } },
    async run({ text }, { home, approve }) {
      if (!text?.trim() || text.length > 2000) return { error: '请提供一份 2000 字以内的草稿。' };
      if (!await approve(text)) return { saved: false, reason: '未获确认，不要再申请。' };
      if (!(await lstat(home)).isDirectory()) return { error: '个人目录已变动。' };
      const drafts = join(home, '草稿');
      await folder(drafts);
      const name = '通知-' + randomUUID().slice(0, 8) + '.txt';
      await writeFile(join(drafts, name), text, { flag: 'wx', mode: 0o600 });
      return { saved: true, file: '草稿/' + name };
    },
  },
];

export const definitions = tools.map(({ name, description, input }) => ({
  type: 'function',
  function: { name, description, parameters: {
    type: 'object', properties: input, required: Object.keys(input), additionalProperties: false,
  } },
}));

export async function execute(call, context) {
  const tool = tools.find(item => item.name === call.name);
  if (!tool) return { error: '没有这个工具。' };
  let args;
  try { args = JSON.parse(call.arguments); }
  catch { return { error: '请检查工具参数。' }; }
  if (Object.entries(tool.input).some(([key, prop]) => typeof args?.[key] !== prop.type))
    return { error: '工具参数缺失或类型不符。' };
  try { return await tool.run(args, context); }
  catch { return { error: '操作失败。检查文件是否可用、资料是否超过 24 KB。' }; }
}
