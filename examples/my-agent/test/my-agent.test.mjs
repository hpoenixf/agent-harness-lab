import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, provider, chat } from '../agent.mjs';
import { execute, prepare, workspace } from '../tools.mjs';

async function setup(t) {
  const home = await mkdtemp(join(tmpdir(), 'my-agent-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  await prepare(home);
  return home;
}

function request(name, args, id = 'a') {
  return { role: 'assistant', content: null, tool_calls: [
    { id, type: 'function', function: { name, arguments: JSON.stringify(args) } },
  ] };
}

const name = '读书会通知.md';
const question = '周末的读书会要自己带书吗？';

test('用本机替身检查模型协议，改通知后两次同题读到的原文不同', async t => {
  const home = await setup(t);
  const config = provider({ DEEPSEEK_API_KEY: 'test-key' });
  const sent = [];
  const next = chat(config, async (url, init) => {
    assert.equal(url.href, 'https://api.deepseek.com/chat/completions');
    assert.equal(init.headers.authorization, 'Bearer test-key');
    assert.equal(init.redirect, 'error');
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'deepseek-flash');
    assert.equal(body.thinking.type, 'disabled');
    assert.ok(!init.body.includes('test-key'));
    assert.ok(body.tools.some(x => x.function.name === 'read_note'));
    sent.push(body);
    const call = body.messages.at(-1).role === 'user';
    const message = call ? request('read_note', { name }) : { role: 'assistant', content: '测试答复' };
    return Response.json({ choices: [{ message, finish_reason: call ? 'tool_calls' : 'stop' }] });
  });
  await ask({ home, question, next });
  await writeFile(join(home, '资料', name), '请自带一本想分享的书。');
  await prepare(home);
  await ask({ home, question, next });
  assert.equal(sent.length, 4);
  assert.doesNotMatch(JSON.stringify(sent[0]), /梧桐书店/);
  assert.equal(sent[1].messages.at(-1).tool_call_id, 'a');
  assert.match(sent[1].messages.at(-1).content, /不用自己带/);
  assert.match(sent[3].messages.at(-1).content, /请自带一本想分享的书/);
  assert.doesNotMatch(JSON.stringify(sent[3]), /不用自己带/);
});

test('资料只读普通短文档，拦住目录穿越、链接、超大文件和未知工具', async t => {
  const home = await setup(t);
  const notes = join(home, '资料');
  await writeFile(join(notes, '自选.txt'), '可查');
  await writeFile(join(notes, '大文档.md'), 'a'.repeat(25 * 1024));
  await writeFile(join(notes, '.私密.md'), '不应读到');
  await symlink(join(home, '要求.md'), join(notes, '别名.md'));
  const ctx = await workspace(home);
  const read = name => execute({ name: 'read_note', arguments: JSON.stringify({ name }) }, ctx);
  assert.equal((await read('自选.txt')).text, '可查');
  for (const item of ['../要求.md', '别名.md', '.私密.md', '大文档.md', 3]) assert.ok((await read(item)).error);
  assert.ok((await execute({ name: 'read_note', arguments: '{' }, ctx)).error);
  assert.ok((await execute({ name: 'unknown', arguments: '{}' }, ctx)).error);
});

test('草稿每次保存要征得同意，不能指定写入路径，拒绝后本轮不能重复申请', async t => {
  const home = await setup(t);
  const question = '整理成一条群通知，存一份本地草稿。';
  const text = '请自带一本书。';
  for (const permit of [false, true]) {
    let prompts = 0;
    const next = async messages => {
      if (messages.at(-1).role === 'user') return request('save_draft', { text, path: '../要求.md' });
      const last = messages.at(-1);
      if (last.tool_call_id === 'a') {
        assert.equal(JSON.parse(last.content).saved, permit);
        return request('save_draft', { text }, 'b');
      }
      assert.ok(JSON.parse(last.content).error);
      return { role: 'assistant', content: '结束' };
    };
    await ask({ home, question, next, approve: async body => { prompts++; assert.equal(body, text); return permit; } });
    assert.equal(prompts, 1);
    assert.equal((await readdir(home)).includes('草稿'), permit);
  }
  const files = await readdir(join(home, '草稿'));
  assert.equal(files.length, 1);
  assert.equal(await readFile(join(home, '草稿', files[0]), 'utf8'), text);
  assert.deepEqual((await workspace(home)).files, [name]);
});

test('保留追问需要的对话，遇到循环有界退出', async t => {
  const home = await setup(t);
  const first = await ask({ home, question, next: async () => ({ role: 'assistant', content: '见通知' }) });
  let count = 0;
  await assert.rejects(ask({ home, history: first.history, question: '在哪里？', next: async messages => {
    assert.equal(messages[1].content, question);
    count++;
    return request('read_note', { name }, String(count));
  } }), /用完/);
  assert.equal(count, 6);
});

test('第六次请求可以直接回答，但不能再发起保存', async t => {
  const home = await setup(t);
  for (const save of [true, false]) {
    let count = 0;
    let approvals = 0;
    const next = async () => {
      if (++count < 6) return request('read_note', { name }, String(count));
      return save ? request('save_draft', { text: '读书会通知' }) : { role: 'assistant', content: '已读完' };
    };
    const result = ask({ home, question, next, approve: async () => { approvals++; return true; } });
    if (save) await assert.rejects(result, /末轮工具未执行/);
    else assert.equal((await result).answer, '已读完');
    assert.equal(count, 6);
    assert.equal(approvals, 0);
    assert.ok(!(await readdir(home)).includes('草稿'));
  }
});

test('兼容端点不接收 DeepSeek Key 或专用字段，也不执行截断的请求', async () => {
  const config = provider({ MY_AGENT_BASE_URL: 'http://127.0.0.1:1234/v1', MY_AGENT_MODEL: 'local', DEEPSEEK_API_KEY: 'private' });
  const next = chat(config, async (url, init) => {
    assert.equal(url.pathname, '/v1/chat/completions');
    assert.ok(!init.headers.authorization);
    assert.ok(!JSON.parse(init.body).thinking);
    return Response.json({ choices: [{ finish_reason: 'length', message: request('read_note', { name }) }] });
  });
  await assert.rejects(next([], []), /没有完整返回/);
  const rejected = chat(config, async () => new Response('secret', { status: 401 }));
  await assert.rejects(rejected([], []), { message: '模型服务返回 HTTP 401。检查 Key 是否正确。' });
});
