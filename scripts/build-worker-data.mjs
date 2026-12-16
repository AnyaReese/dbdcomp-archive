import { readFile, writeFile } from 'node:fs/promises';
import { normalize } from '../src/data/knowledge/player-teams.mjs';

// Vol. 18 is a standalone English page. Map its prose to the original block numbers.
async function specialEdition(){
  const page=await readFile(new URL('../src/pages/en/issues/vol-18.astro',import.meta.url),'utf8');
  const body=page.split('class="article-content"')[1];
  const paragraphs=[...body.matchAll(/<p(?: [^>]*)?>([\s\S]*?)<\/p>/g)]
    .map(m=>m[1].replace(/<[^>]*>/g,'').replaceAll('&amp;','&').trim());
  const blocks=[0,1,2,3,4,6,7,8,null,27,28,29,35,36,37,41,42,51,54,55,66,67,76,77,null];
  if(paragraphs.length!==blocks.length||!paragraphs[12].includes('Ascent'))throw Error('Check Vol. 18 English section mapping');
  const rows=[];
  blocks.forEach((block,i)=>{if(block!==null)rows[block]=paragraphs[i];});
  return rows;
}

export async function buildWorkerData() {
  const issues = JSON.parse(await readFile(new URL('../src/data/issues.json', import.meta.url), 'utf8'));
  const published = JSON.parse(await readFile(new URL('../src/data/english-drafts.json', import.meta.url), 'utf8'));
  published['vol-18']=await specialEdition();
  const queue = issues.filter(i => i.publishedAt >= '2026-12-04' && !published[i.slug])
    .map(({slug,title,blocks}) => ({slug,title,blocks}));
  const guideIds = Object.keys(JSON.parse(await readFile(new URL('../src/data/guide-dates.json', import.meta.url),'utf8')));
  const rules = JSON.parse(await readFile(new URL('../public/balance-data/catalog.json', import.meta.url),'utf8')).profiles;
  const documents = [];
  const englishPostings=Object.create(null);
  const postings = Object.create(null);
  for (const issue of issues) {
    for (const [index, block] of issue.blocks.entries()) {
      const text = block.nodes?.map(n => n.text).join('').trim();
      if (!text) continue;
      const id = documents.length;
      const draft=published[issue.slug];
      const blockEn=issue.slug==='vol-18'||draft?.length===issue.blocks.length?draft?.[index]:null;
      const en=(Array.isArray(blockEn)?blockEn.join(' '):blockEn)?.trim()||undefined;
      documents.push({ slug: issue.slug, index, text, en });
      if(en)for(const token of new Set(normalize(en).match(/[a-z0-9]+/g))){
        (englishPostings[token]??=[]).push(id);
      }
      for (const token of new Set(normalize(text).match(/[a-z0-9]+/g))) {
        (postings[token] ??= []).push(id);
      }
    }
  }
  const metadata = Object.fromEntries(issues.map(({ id,slug, title, sourceUrl, publishedAt, volume }) =>
    [slug, { id,published:slug==='vol-18'||!!published[slug],title, url: sourceUrl, date: publishedAt.slice(0, 10), volume }]));
  await writeFile(new URL('../worker/issue.generated.json', import.meta.url), JSON.stringify({ metadata, documents, postings, englishPostings, queue, guideIds, rules }));
}
