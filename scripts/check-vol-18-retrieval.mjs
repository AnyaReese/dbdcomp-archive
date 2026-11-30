import assert from 'node:assert/strict';
import { buildWorkerData } from './build-worker-data.mjs';
import players from '../src/data/knowledge/player-records.json' with { type: 'json' };

await buildWorkerData();
const { playerTeams, retrieve, sourceFor } = await import('../worker/retrieve.mjs');

assert.ok(Array.isArray(players), 'player-records.json must contain an array');
for (const record of players) {
  for (const field of ['handle', 'team', 'event', 'date', 'sourceTitle', 'sourceUrl']) {
    assert.ok(typeof record[field] === 'string' && record[field].trim(), `Missing ${field} in a player record`);
  }
  assert.match(record.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new URL(record.sourceUrl).protocol, 'https:');
  if (record.role !== undefined) assert.ok(['guest', 'national'].includes(record.role), 'Invalid player role');
  if (record.aliases !== undefined) {
    assert.ok(Array.isArray(record.aliases) && record.aliases.every((alias) => typeof alias === 'string' && alias.trim()), 'Invalid player aliases');
  }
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
  console.log(`${sourceFor(chinese.index).section} / block ${chinese.index} · 中英文命中同一段`);
}

const noah = playerTeams('Noah 在哪个战队？');
assert.deepEqual(noah, playerTeams('Which team did Noah join?'));
assert.equal(noah[0].team, 'Elysium');
assert.ok(noah[0].date && noah[0].source.url);
const boletar = playerTeams('Boletar 代表过哪些队伍？');
assert.deepEqual(boletar, playerTeams('Which teams did Boletar represent?'));
assert.deepEqual(boletar.map(({ team, role }) => [team, role]), [['Jinx', 'guest'], ['Saudi Arabia', 'national']]);
assert.deepEqual(playerTeams('UnknownHandle 在哪个队？'), []);
assert.equal(playerTeams('Note 为什么没参加对 Serein 的比赛？'), null);
console.log('中英文队伍查询返回同一组带出处的历史记录');

const { default: worker } = await import('../worker/index.mjs');
const ask = (question, env = {}) => worker.fetch(new Request('https://example.test/api/ask', {
  method: 'POST',
  body: JSON.stringify({ question }),
}), env);
const basics = await (await ask('what is comp dbd')).json();
assert.equal(basics.kind, 'general');
assert.match(basics.answer, /competitive Dead by Daylight/);
assert.equal(basics.sources.length, 1);
assert.match((await (await ask('什么是竞技黎明杀机？')).json()).answer, /竞技比赛/);
const general = await (await ask('What does looping mean in DBD?', {
  ASK_LIMITER: { limit: async () => ({ success: true }) },
  AI: { run: async (_model, { messages }) => {
    assert.match(messages[0].content, /general game knowledge/);
    assert.deepEqual(JSON.parse(messages[1].content), { question: 'What does looping mean in DBD?' });
    return { choices: [{ message: { content: 'Looping means using obstacles to extend a chase.' } }] };
  } },
})).json();
assert.equal(general.kind, 'general');
assert.deepEqual(general.sources, []);
assert.match(general.answer, /extend a chase/);
assert.deepEqual(await (await ask('Which team is UnlistedPlayer on?')).json(), { answer: null, sources: [] });
console.log('通用 DBD 问题可直接解释，未知阵容保留无记录状态');
