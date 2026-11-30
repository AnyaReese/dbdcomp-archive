import assert from 'node:assert/strict';
import { retrieve, sourceFor } from '../worker/retrieve.mjs';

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
