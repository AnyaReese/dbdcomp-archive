import { readFile, writeFile } from 'node:fs/promises';
import { normalize } from '../src/data/knowledge/player-teams.mjs';

export async function buildWorkerData() {
  const issues = JSON.parse(await readFile(new URL('../src/data/issues.json', import.meta.url), 'utf8'));
  const published = JSON.parse(await readFile(new URL('../src/data/english-drafts.json', import.meta.url), 'utf8'));
  const queue = issues.filter(i => i.publishedAt >= '2026-12-04' && !published[i.slug])
    .map(({slug,title,blocks}) => ({slug,title,blocks}));
  const documents = [];
  const postings = Object.create(null);
  for (const issue of issues) {
    for (const [index, block] of issue.blocks.entries()) {
      const text = block.nodes?.map(n => n.text).join('').trim();
      if (!text) continue;
      // The supplied English edition omits this personal medical update.
      if (issue.slug === 'vol-15-53357303' && text.includes('KL的手术')) continue;
      const id = documents.length;
      documents.push({ slug: issue.slug, index, text });
      for (const token of new Set(normalize(text).match(/[a-z0-9]+/g))) {
        (postings[token] ??= []).push(id);
      }
    }
  }
  const metadata = Object.fromEntries(issues.map(({ slug, title, sourceUrl, publishedAt, volume }) =>
    [slug, { title, url: sourceUrl, date: publishedAt.slice(0, 10), volume }]));
  await writeFile(new URL('../worker/issue.generated.json', import.meta.url), JSON.stringify({ metadata, documents, postings, queue }));
}
