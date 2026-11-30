import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readData = async (name) => JSON.parse(await readFile(new URL(`../src/data/${name}`, import.meta.url)));
const [knowledge, issues] = await Promise.all([readData('knowledge/vol-18.json'), readData('issues.json')]);
const issue = issues.find(({ id }) => id === knowledge.issueId);
const normalize = (text) => text.normalize('NFKC').toLowerCase()
  .replace(/(?<=\p{Script=Han})(?=[a-z\d])|(?<=[a-z\d])(?=\p{Script=Han})/gu, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const concepts = [
  ...knowledge.glossary.map(({ zh, en, aliases }) => [zh, en, ...aliases]),
  ...knowledge.teams.map(({ name, aliases }) => [name, ...aliases]),
  ...new Set(knowledge.playerRecords.map(({ handle }) => handle))
].map((entry) => (Array.isArray(entry) ? entry : [entry]).map(normalize));

function matches(text, alias) {
  return /\p{Script=Han}/u.test(alias) ? text.includes(alias) : ` ${text} `.includes(` ${alias} `);
}

function retrieve(question) {
  const query = normalize(question);
  const requested = concepts.filter((aliases) => aliases.some((alias) => matches(query, alias)));
  return issue.blocks.flatMap((block, index) => {
    const text = block.nodes?.map(({ text }) => text).join('') ?? '';
    const normalized = normalize(text);
    const score = requested.filter((aliases) => aliases.some((alias) => matches(normalized, alias))).length;
    return score ? [{ index, text, score }] : [];
  }).sort((a, b) => b.score - a.score || a.index - b.index)[0];
}

const cases = [
  ['万圣赛季 X9 对 Serein 时 Note 出场了吗？', 'Did Note play for X9 Clan against Serein in the DBDL All Hallows League?', /Note有事没来/],
  ['ASC 对 ELY 时 Xeno 打了什么？', 'What did Xeno play when Ascent faced Elysium?', /3s1f/],
  ['Noah 从 Mercy 加入 ELY 了吗？', 'Did Noah join Elysium from Mercy?', /临时队员/],
  ['Boletar 给 Jinx 当过外援吗？', 'Was Boletar a guest player for Jinx?', /外援/]
];

for (const [zh, en, evidence] of cases) {
  const chinese = retrieve(zh);
  const english = retrieve(en);
  assert.ok(chinese && english, zh);
  assert.equal(chinese.index, english.index, zh);
  assert.match(chinese.text, evidence);
  const section = knowledge.sections.find(({ blockRange: [start, end] }) => start <= chinese.index && chinese.index < end);
  console.log(`${section.id} / block ${chinese.index} · 中英文命中同一段`);
}
