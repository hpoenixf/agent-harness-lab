import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { Writable } from 'node:stream';
import { resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { assertSupportedNode } from '../../scripts/node-version.mjs';
import { ask, chat, provider } from './agent.mjs';
import { prepare } from './tools.mjs';

function show(text) {
  console.log(stripVTControlCharacters(text).replace(/[\r\x00-\x08\x0b-\x1f\x7f]/g, ''));
}

function trace(name, result) {
  if (result.error) show('工具未完成 · ' + result.error);
  else if (name === 'read_note') show('已读取 · ' + result.name);
  else if (name === 'save_draft') show(result.saved ? '已保存 · my-agent/' + result.file : '未保存草稿');
  else show('已调用 · ' + name);
}

async function main() {
  assertSupportedNode();
  const home = resolve('my-agent');
  await prepare(home);
  if (process.argv[2] === '--init') {
    show('已准备好 my-agent/资料 和 my-agent/要求.md，原有文件不会被覆盖。没有调用模型。');
    return;
  }
  const config = provider(process.env);
  show('Mini Agent · ' + config.model + ' · ' + config.url.origin);
  show('提问后，问题、偏好、文件名和工具读到的正文会发给模型服务，可能计费。');
  if (!stdin.isTTY) throw new Error('请在自己的交互式终端运行 npm run my-agent。');

  // 单独读取 Key，不回显，不写文件，也不进入提问历史。
  if (!config.key && !config.local) {
    const hidden = new Writable({ write(_chunk, _encoding, done) { done(); } });
    const secret = createInterface({ input: stdin, output: hidden, terminal: true, historySize: 0 });
    try {
      stdout.write('请粘贴 API Key（输入不可见，按回车确认） ');
      config.key = (await secret.question('')).trim();
    } finally { secret.close(); stdout.write('\n'); }
    if (!config.key) return;
  }
  const next = chat(config);
  const terminal = createInterface({ input: stdin, output: stdout, historySize: 0 });
  const approve = async text => {
    show('\n拟保存的本地草稿\n' + text);
    return (await terminal.question('输入“保存”确认，直接回车取消 › ')).trim() === '保存';
  };
  let history = [];
  show('先试试：周末的读书会要自己带书吗？');
  show('换资料后输入 /刷新 清空对话，输入 /退出 结束。');
  try {
    while (true) {
      const question = (await terminal.question('你 › ')).trim();
      if (!question) continue;
      if (question === '/退出') break;
      if (question === '/刷新') { history = []; show('已清空对话，下次提问重新查资料。'); continue; }
      if (/^sk-\S+/.test(question)) { show('请勿把 Key 当成提问。'); continue; }
      try {
        const result = await ask({ home, history, question, next, log: trace, approve });
        history = result.history;
        show('Mini Agent › ' + result.answer);
      } catch (error) {
        show(/^(模型|这次提问|单次请求)/.test(error.message) ? error.message : '请检查资料文件夹、网络和模型设置。');
      }
    }
  } finally { terminal.close(); }
}

main().catch(error => {
  show(/^(请|This lab supports)/.test(error.message) ? error.message : '启动失败，请检查 Node 版本、模型地址和个人目录。');
  process.exitCode = 1;
});
