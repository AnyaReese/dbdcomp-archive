import { readFile, writeFile } from 'node:fs/promises';
import { normalize } from '../src/data/knowledge/player-teams.mjs';

export async function buildWorkerData() {
  const issues = JSON.parse(await readFile(new URL('../src/data/issues.json', import.meta.url), 'utf8'));
  const published = JSON.parse(await readFile(new URL('../src/data/english-drafts.json', import.meta.url), 'utf8'));
  const queue = issues.filter(i => i.publishedAt >= '2026-12-04' && !published[i.slug])
    .map(({slug,title,blocks}) => ({slug,title,blocks}));
  const guideIds = Object.keys(JSON.parse(await readFile(new URL('../src/data/guide-dates.json', import.meta.url),'utf8')));
  const rules = JSON.parse(await readFile(new URL('../public/balance-data/catalog.json', import.meta.url),'utf8')).profiles;
  const documents = [];
  const postings = Object.create(null);
  for (const issue of issues) {
    for (const [index, block] of issue.blocks.entries()) {
      const text = block.nodes?.map(n => n.text).join('').trim();
      if (!text) continue;
      const id = documents.length;
      documents.push({ slug: issue.slug, index, text });
      for (const token of new Set(normalize(text).match(/[a-z0-9]+/g))) {
        (postings[token] ??= []).push(id);
      }
    }
  }
  const metadata = Object.fromEntries(issues.map(({ id,slug, title, sourceUrl, publishedAt, volume }) =>
    [slug, { id,published:slug==='vol-18'||!!published[slug],title, url: sourceUrl, date: publishedAt.slice(0, 10), volume }]));
  await writeFile(new URL('../worker/issue.generated.json', import.meta.url), JSON.stringify({ metadata, documents, postings, queue, guideIds, rules }));
}
