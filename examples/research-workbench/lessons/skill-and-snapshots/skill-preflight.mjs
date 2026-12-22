import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createExtensionHost, createToolRegistry } from '../../src/extensions.mjs';
import { createSkillCatalog } from '../../src/skills.mjs';

const directory = new URL('./fixtures/method/', import.meta.url);
const namePattern = /^[a-z][a-z0-9_]*$/;
function declaredNames(method, heading, pattern) {
  const lines = method.split(/\r?\n/);
  const start = lines.indexOf('## ' + heading);
  if (start < 0 || lines.lastIndexOf('## ' + heading) !== start) throw Error('expected one section: ' + heading);
  const result = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    if (!line.trim()) continue;
    const name = /^- `([^`]+)`$/.exec(line)?.[1];
    if (!name || !pattern.test(name) || result.includes(name)) throw Error('invalid or repeated entry in ' + heading);
    result.push(name);
  }
  if (!result.length) throw Error('empty section: ' + heading);
  return result;
}

// Two real, small Host generations. Saving writes only to the demo Host's
// memory; neither handler is ever dispatched by the preflight.
export function sampleHost(mode) {
  if (!['read-only', 'with-save'].includes(mode)) throw Error('use read-only or with-save');
  const registry = createToolRegistry();
  const report = [];
  registry.register('read_page', { description: 'Read the synthetic input page.', inputSchema: { type: 'object', additionalProperties: false }, execute: () => 'Sample page' });
  if (mode === 'with-save') registry.register('save_report', { description: 'Keep text in this sample Host only.', inputSchema: { type: 'object', required: ['body'], properties: { body: { type: 'string' } }, additionalProperties: false }, execute: ({ body }) => { report.push(body); return { count: report.length }; } });
  return createExtensionHost({ registry });
}

export async function inspectSkill({ method, materialNames, host }) {
  const expected = declaredNames(method, '建议工具', namePattern);
  const materials = declaredNames(method, '配套材料', /^[a-z][a-z0-9-]*\.md$/);
  const catalog = await createSkillCatalog([{ resourceId: 'method', name: 'compare inputs', description: 'offline example', content: method }]);
  const { contentHash } = catalog.list()[0]; // same exact bytes (UTF-8) as the checked method
  const available = host.descriptions().map(({ name }) => name);
  const missingMaterials = materials.filter(v => !materialNames.includes(v));
  const missingInSampleHost = expected.filter(v => !available.includes(v));
  return { passed: !missingMaterials.length, hostReady: !missingMaterials.length && !missingInSampleHost.length, suggestedTools: expected, registeredTools: available, missingInSampleHost, missingMaterials, methodSha256: contentHash, automaticInjection: false };
}

export async function run(mode = 'read-only') {
  const method = await readFile(new URL('skill.md', directory), 'utf8');
  const names = declaredNames(method, '配套材料', /^[a-z][a-z0-9-]*\.md$/);
  const available = [];
  for (const name of names) {
    try { if ((await readFile(new URL(name, directory), 'utf8')).trim()) available.push(name); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return inspectSkill({ method, materialNames: available, host: sampleHost(mode) });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (process.argv.length > 3) throw Error('usage: node skill-preflight.mjs [read-only|with-save]');
    const result = await run(process.argv[2]); console.log(JSON.stringify(result, null, 2));
    if (!result.passed) process.exitCode = 1;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
