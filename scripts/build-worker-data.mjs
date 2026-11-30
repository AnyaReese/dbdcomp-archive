import { readFile, writeFile } from 'node:fs/promises';

const fromData = (file) => readFile(new URL(`../src/data/${file}`, import.meta.url), 'utf8').then(JSON.parse);

export async function buildWorkerData() {
  const [knowledge, issues] = await Promise.all([fromData('knowledge/vol-18.json'), fromData('issues.json')]);
  const issue = issues.find(({ id }) => id === knowledge.issueId);
  if (!issue) throw new Error('Vol. 18 is missing from the archive');
  const snapshot = {
    title: issue.title,
    paragraphs: issue.blocks.map((block) => block.nodes?.map(({ text }) => text).join('') ?? ''),
  };
  await writeFile(new URL('../worker/issue.generated.json', import.meta.url), JSON.stringify(snapshot));
}
