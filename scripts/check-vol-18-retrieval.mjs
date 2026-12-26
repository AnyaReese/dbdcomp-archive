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
  assert.equal(chinese.slug, 'vol-18');
  assert.equal(chinese.slug, english.slug);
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
assert.deepEqual(boletar.map(({ team, role }) => [team, role]), [['Jinx', 'guest'], ['Saudi Arabia', 'national'], ['Praxis', undefined]]);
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

for (const [zh, en, slug, index] of [
  ['世界杯决赛谁赢了？', 'Who won the World Cup final?', 'vol-3', 15],
  ['Zaka 什么时候加入 INV 的？', 'When did Zaka join Invictus?', 'vol-15', 3],
  ['第19期 INV 对 ELY 谁赢了？', 'Who won INV vs ELY in Vol. 19?', 'vol-19', 7],
  ['大师赛决赛比分？', 'What was the Masters final score?', 'special-53619180', 6],
]) {
  for (const question of [zh, en]) {
    const hit = retrieve(question);
    assert.equal(hit?.slug, slug, question);
    assert.equal(hit.index, index);
    assert.ok(sourceFor(index, slug).url.includes('bilibili.com'));
  }
}
const friendly = playerTeams('树海友谊赛 X9 的阵容是什么？');
assert.deepEqual(friendly, playerTeams('Who played for X9 in the Treesea friendly?'));
assert.deepEqual(friendly.map(r => r.handle), ['Note', 'Wispy', 'Jah', 'Angelz']);
assert.deepEqual(playerTeams('Serein 阵容'), playerTeams('What is the Serein roster?'));
assert.equal(playerTeams('Serein 阵容').length, 6);
const directory = (await import('../src/data/knowledge/directory.json', {with:{type:'json'}})).default;
for (const team of directory.teams.filter(t=>t.verifiedOn)) {
  for (const query of [team.team+' 阵容', team.team+' roster']) {
    const entries = playerTeams(query).filter(r=>r.source.url===team.sourceUrl);
    assert.deepEqual(entries.map(r=>r.handle),team.players.map(p=>p.handle),query);
    assert(entries.every(r=>r.date===team.verifiedOn));
  }
}
assert.equal(playerTeams('Noah 在 LAN 效力哪支队？')[0].role, 'guest');
assert.equal(playerTeams('哪个队有 PotatoLegion？')[0].team, 'Invasion');
console.log('跨期检索、目录快照、历史阵容通过');

const mixed = 'ASC 对 ELY 时 Xeno 打了什么？ asc和ely都是啥，bp又是啥。你怎么评价上队员了';
for (const question of [mixed,'ASC 对 ELY 时 Xeno 打了啥杀手？','Which killers did Xeno play against Ascent?','Xeno 对阵 Ascent 时前两局成绩如何？','How did Xeno do in the first two games against Ascent?']){
  assert.equal(playerTeams(question),null);
  const reply=await (await ask(question)).json();
  assert.match(reply.answer,/3s1f.*5s4f/);
  assert.equal(reply.sources[0].title,'DBDCOMP Vol. 18');
  assert.match(reply.sources[1].url,/BV1RPsc6dEmi/);
  assert.match(reply.answer,/地狱修士.*3s1f.*幽灵.*5s4f|Cenobite.*3s1f.*Wraith.*5s4f/);
  if(question===mixed)for(const term of ['ASC = Ascent','ELY = Elysium','禁选','推断'])assert(reply.answer.includes(term));
}
assert.equal(playerTeams('你怎么评价 ASC 的队员？'),null);
assert.deepEqual(playerTeams('Serein 有哪些队员？'),playerTeams('Serein 阵容'));
console.log('复合问题、缩写与选手战绩通过');

for(const question of ['is v1 bad','Is V1 a good player?','V1 菜吗？','谁是V1','Who is v1?']){
  const reply=await (await ask(question)).json();
  assert.match(reply.answer,/V1.*Praxis/);
  assert.match(reply.answer,/three swings|连空三刀/);
  assert.equal(reply.sources[0].block,17);
  assert.equal(retrieve(question).slug,'vol-17');
  assert.doesNotMatch(reply.answer,/Revival|DBDR/);
}
const {playerQuestion}=await import('../src/data/knowledge/player-teams.mjs');
assert.equal(playerQuestion('Is t2 bad?').record.handle,'T2');
for(const q of ['is v10 bad','is 1v1 bad','is v1.2 bad','is v1 bad against X9?'])assert.equal(playerQuestion(q),undefined);
const {publicPrompt}=await import('../worker/pool.mjs');
const names=q=>JSON.parse(publicPrompt(q,{text:'V1、V10、Note'})[1].content).names;
assert.deepEqual(names('is v1 bad'),['V1']);
assert.deepEqual(names('is v10 bad'),['V10']);
console.log('Player identity, performance evidence and short handle boundaries passed');
for(const question of ["whos momo","Who's Momo?",'who’s momo','Who is Momo']){
  const reply=await (await ask(question)).json();
  assert.match(reply.answer,/Momo.*United States.*DBDLAN/);
  assert.doesNotMatch(reply.answer,/\p{Script=Han}/u);
  assert.equal(reply.sources[0].block,9);
}
assert.match((await (await ask('Momo是谁')).json()).answer,/美国队/);

const {understand,classify}=await import('../worker/intent.mjs');
assert.match(retrieve('How did V1 perform?').text,/three swings/);
assert.match(retrieve('Does V1 run DBDR?').text,/run DBDR/);
assert.match(retrieve('V1 的高光表现').text,/连空三刀/);
assert.match(retrieve('When did Zaka join Invictus?').text,/Zaka/);
assert.match(retrieve('What did Xeno play against Ascent?').text,/Ascent/);
assert.match(retrieve('Who won the World Cup final?').text,/葡萄牙/);
const vague='What is V1 known for?';
const calls=[];
const envIntent={ASK_LIMITER:{limit:async()=>({success:true})},AI:{run:async(_,input)=>{
  calls.push(input.messages);
  return {response:calls.length===1?'performance':'V1 played Survivor for Praxis.'};
}}};
const resolved=await (await ask(vague,envIntent)).json();
assert.equal(calls.length,2);
assert.match(calls[0][0].content,/Classify/);
assert.match(JSON.parse(calls[1][1].content).excerpt,/three swings/);
assert.match(resolved.sources[0].title,/17/);
assert.equal((await classify(vague,understand(vague),{...envIntent,AI:{run:async()=>({response:'invented player'})}})).intent,'other');
assert.equal((await (await ask('Who is V1?',envIntent)).json()).answer.startsWith('V1 is a competitive'),true);
assert.equal(calls.length,2);
console.log('Intent classification, grounded retrieval and published English passages passed');
for(const question of ['wtf is v1','who tf is V1?','what the hell is V1','whos v1','tell me about V1']){
  const reply=await (await ask(question)).json();
  assert.match(reply.answer,/^V1 is a competitive Dead by Daylight player/);
  assert.doesNotMatch(reply.answer+reply.sources[0].title,/\p{Script=Han}|DBDR/u);
}
const informal=await (await ask('Can you put a name to V1?',{...envIntent,AI:{run:async()=>({response:'identity'})}})).json();
assert.match(informal.answer,/^V1 is a competitive/);
const prompts=[];
const unknown=await (await ask('Never heard of Momo, give me the rundown',{...envIntent,AI:{run:async(_,input)=>{
  prompts.push(input.messages);
  return {response:prompts.length===1?'other':'Momo was listed on the United States roster.'};
}}})).json();
assert.match(JSON.parse(prompts[1][1].content).excerpt,/Momo.*United States roster/);
assert.ok(unknown.sources.some(s=>/12/.test(s.title)));

const informalRating='hows momos performance? isnt his performance recorded in the docs?';
assert.deepEqual(understand(informalRating).players,['Momo']);
const {playerContext}=await import('../worker/retrieve.mjs');
for(const q of [informalRating,"How's Momo’s performance?",'Momo表现怎么样？']){
  const bundle=playerContext(q,understand(q),retrieve(q));
  assert.ok(bundle.sources.some(s=>s.block===7&&/11/.test(s.title)));
  assert.ok(bundle.sources.some(s=>s.block===15&&/11/.test(s.title)));
  assert.ok(bundle.sources.some(s=>/17/.test(s.title)));
  assert.doesNotMatch(bundle.text,/docs.google.com/);
  assert.ok(Buffer.byteLength(bundle.text)<=11000);
}
const scoped='Momo performance in Vol. 11';
assert.ok(playerContext(scoped,understand(scoped),retrieve(scoped)).sources.every(s=>s.title.endsWith('11')));
const multi=await (await ask(informalRating,{...envIntent,AI:{run:async(_,input)=>{
  const {excerpt}=JSON.parse(input.messages[1].content);
  const id=excerpt.match(/\[(\d+)\] DBDCOMP Vol. 11 .*\nGame 1 was Blight/)[1];
  return {response:'Momo posted a 4k1 on Blight ['+id+'].'};
}}})).json();
assert.equal(multi.sources.length,1);
assert.equal(multi.sources[0].block,7);
console.log('Cross-report player evidence, scope and selected citations passed');
