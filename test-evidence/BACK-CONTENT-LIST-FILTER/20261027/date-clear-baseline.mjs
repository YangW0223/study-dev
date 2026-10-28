import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = '/Users/yang/Desktop/Projects/emab/back';
const source = execFileSync('git', ['show', 'HEAD:src/views/course/content/index.vue'], { cwd: root, encoding: 'utf8' });
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const result = { revision, sourceSha256: createHash('sha256').update(source).digest('hex'), scope: '旧源码日期处理函数接收实际清空事件的 null 值；非旧版页面回放', cases: [] };
for (const name of ['createTimeChange', 'publishTimeChange']) {
  const match = source.match(new RegExp('function ' + name + '\\(item: any\\) \\{([\\s\\S]*?)\\n\\}'));
  if (!match) throw new Error('旧版处理函数不匹配，请勿覆盖基线');
  let failure;
  try { new Function('item', 'state', 'createTime', 'publishTime', match[1])(null, { queryForm: {} }, { value: [] }, { value: [] }); }
  catch (error) { failure = String(error); }
  if (!failure?.includes('TypeError')) throw new Error('未复现日期清空错误');
  result.cases.push({ name, input: null, failure });
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'date-clear-baseline.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
