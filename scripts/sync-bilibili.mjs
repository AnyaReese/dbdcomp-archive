import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const collection = 1059902;
const author = 3546631626558260;
const pageSize = 30;
const known = new Set(JSON.parse(await readFile('src/data/issues.json', 'utf8')).map(({ id }) => String(id)));
const pending = new Set();

for (let page = 1; ; page += 1) {
  const response = await fetch(
    `https://api.bilibili.com/x/article/list/web/articles?id=${collection}&pn=${page}&ps=${pageSize}&sort=0`,
    { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.bilibili.com/' }, signal: AbortSignal.timeout(30000) },
  );
  if (!response.ok) throw new Error(`Bilibili 合集请求失败 HTTP ${response.status}`);
  const { code, message, data } = await response.json();
  if (code !== 0 || data?.list?.mid !== author || !Array.isArray(data.articles)) {
    throw new Error(`Bilibili 合集响应异常 ${code} ${message ?? ''}`);
  }
  for (const article of data.articles) {
    const id = String(article.id);
    if (article.author_uid === author && !article.only_fans && /^\d+$/.test(id) && !known.has(id)) pending.add(id);
  }
  if (page * pageSize >= data.list.articles_count) break;
  if (!data.articles.length || page >= 100) throw new Error('Bilibili 合集分页不完整');
}

console.log(pending.size ? `待导入 ${[...pending].join(', ')}` : '没有新的赛事简报');
if (pending.size && !process.argv.includes('--check')) {
  const result = spawnSync(process.execPath, ['scripts/import-bilibili.mjs', ...pending], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
