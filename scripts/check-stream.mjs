import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
import {collect} from '../worker/stream.mjs';
const encoder=new TextEncoder();
const signal=new AbortController().signal;
const sse=event=>'data: '+JSON.stringify(event)+'\r\n\r\n';
const bytes=text=>new ReadableStream({start(c){
  for(const byte of encoder.encode(text))c.enqueue(Uint8Array.of(byte));
  c.close();
}});
const text=sse({response:'选手'})+'data: [DONE]\n\n';
assert.equal((await collect(bytes(text),'cloudflare',()=>{},signal,false)).response,'选手');
await assert.rejects(collect(bytes(sse({response:'partial'})),'cloudflare',()=>{},signal,true));
const env={ASK_LIMITER:{limit:async()=>({success:true})},AI:{}};
const ask=question=>worker.fetch(new Request('https://test/api/ask',{method:'POST',
  headers:{Accept:'application/x-ndjson','Content-Type':'application/json'},body:JSON.stringify({question})}),env);
let source;
env.AI.run=async (_,input)=>{
  assert.equal(input.stream,true);
  assert.match(input.messages[0].content,/only in English/);
  return new ReadableStream({start(c){source=c;c.enqueue(encoder.encode(sse({choices:[{delta:{content:'First'}}]})));}});
};
const reply=await ask('How did Praxis play against Invictus?');
assert.match(reply.headers.get('content-type'),/ndjson/);
const reader=reply.body.pipeThrough(new TextDecoderStream()).getReader();
assert.deepEqual(JSON.parse((await reader.read()).value),{delta:'First'});
source.enqueue(encoder.encode(sse({choices:[{delta:{content:' answer.'},finish_reason:'stop'}]})));
source.close();
assert.equal(JSON.parse((await reader.read()).value).delta,' answer.');
const result=JSON.parse((await reader.read()).value).final;
assert.equal(result.answer,'First answer.');
assert(result.sources.length);
assert((await reader.read()).done);
env.AI.run=async()=>bytes(sse({response:'这是中文回答'}));
env.GEMINI_FREE_KEY='test';
env.MONITOR={idFromName:x=>x,get:()=>({fetch:async()=>new Response(null,{status:204})})};
let called=false;
globalThis.fetch=async(url,init)=>{
  called=true;
  assert.match(url,/streamGenerateContent\?alt=sse/);
  assert(!init.body.includes('USER-SECRET'));
  const event={candidates:[{content:{parts:[{text:'private thought',thought:true},{text:'English answer.'}]},finishReason:'STOP'}]};
  return new Response(bytes(sse(event)));
};
const events=(await (await ask('How did Praxis play against Invictus? USER-SECRET')).text()).trim().split('\n').map(JSON.parse);
assert(called);
assert(events[0].reset);
assert.equal(events[1].delta,'English answer.');
assert.match(events[2].final.answer,/Gemini.*\n\nEnglish answer/);
assert(!JSON.stringify(events).includes('private thought'));
console.log('Streaming before completion, UTF-8, incomplete responses, language fallback and privacy passed');
const {meteredAI}=await import('../worker/monitor.mjs');
let cancelled=false;
const slow={AI:{run:async()=>new ReadableStream({cancel(){cancelled=true;}})}};
await assert.rejects(meteredAI(slow,500,'ask',()=>{},true,10).run('test',{}),/timeout/);
assert(cancelled);
await assert.rejects(collect(bytes(sse({response:'This answer is in English.'})+'data: [DONE]\n'),'cloudflare',()=>{},signal,false),/Wrong language/);

// Stream only factual progress. Feed requests never carry the question.
let feedURL;
globalThis.fetch=async (url,init)=>{
  assert.equal(init.redirect,'manual');
  feedURL=url;
  return new Response('<item><title>Update</title><link><![CDATA[https://store.steampowered.com/news/app/381210/view/123]]></link><pubDate>Thu, 10 Dec 2026 16:03:39 +0000</pubDate><description>Patch details</description></item>');
};
env.AI.run=async()=>bytes(sse({response:'Patch details [1].'})+'data: [DONE]\n');
const news=(await (await ask('Latest DBD patch USER-SECRET')).text()).trim().split('\n').map(JSON.parse);
assert.equal(feedURL,'https://store.steampowered.com/feeds/news/app/381210/?l=english');
assert.equal(news[0].stage,'steam');
assert.equal(news[1].stage,'compare');
assert.match(news.at(-1).final.sources[0].url,/view\/123$/);
assert.ok(news.at(-1).final.checkedAt);
globalThis.fetch=async (url,init)=>{
  assert.equal(init.redirect,'manual');
  if(url===feedURL)return new Response('blocked',{status:403});
  assert.equal(new URL(url).hostname,'api.steampowered.com');
  assert.ok(!url.includes('USER-SECRET'));
  const item={appid:381210,feedname:'steam_community_announcements',date:1796918619,title:'Update',contents:'Patch details'};
  return Response.json({appnews:{appid:381210,newsitems:[{...item,feedname:'other'},item]}});
};
const backup=JSON.parse((await (await ask('Latest DBD patch USER-SECRET')).text()).trim().split('\n').at(-1)).final;
assert.equal(backup.sources.length,1);
assert.equal(backup.sources[0].date,'2026-12-10');
assert.equal(backup.sources[0].url,'https://store.steampowered.com/news/app/381210/');
globalThis.fetch=async()=>new Response('unavailable',{status:503});
const offline=JSON.parse((await (await ask('最新游戏补丁')).text()).trim().split('\n').at(-1)).final;
assert.ok(offline.unverified);
assert.match(offline.answer,/无法核实/);
console.log('Live feed progress, source URL, privacy and outage handling passed');

const chat=async(question,history)=>worker.fetch(new Request('https://test/api/ask',{method:'POST',
  headers:{Accept:'application/x-ndjson','Content-Type':'application/json'},body:JSON.stringify({question,history})}),env);
const history=[{question:'Xeno 对阵 Ascent 时前两局成绩如何？',answer:'3s1f 和 5s4f'}];
env.AI.run=async(_,input)=>{
  assert.deepEqual(JSON.parse(input.messages[1].content).history,history);
  return {response:'Xeno 对阵 Ascent 时第二局用的什么杀手？'};
};
const follow=await (await chat('第二局呢？',history)).json();
assert.match(follow.answer,/幽灵.*5s4f/);
history.push({question:'第二局呢？',answer:follow.answer.slice(0,450)});
env.AI.run=async()=>({response:'Momo是谁'});
assert.match((await (await chat('换成 Momo 呢?',history)).json()).answer,/美国队/);
env.AI.run=async()=>{throw Error('unavailable')};
assert.equal((await (await chat('他呢？',history)).json()).unverified,true);
let requests=0;
globalThis.fetch=async (url,init)=>{
  assert.equal(init.redirect,'manual');
  assert.equal(url,'https://compdbd.fyi/static/contentIndex.json');
  requests++;
  return Response.json({'Teams/Praxis':{slug:'Teams/Praxis',title:'Team Praxis',content:'Team Praxis merged.'}});
};
env.AI.run=async(_,input)=>input.messages[0].content.includes('community wiki')
  ?bytes(sse({response:'Team Praxis merged [1].'})+'data: [DONE]\n')
  :bytes(sse({response:'SEA'})+sse({response:'RCH: Praxis'})+'data: [DONE]\n');
const toolEvents=(await (await ask('How did Praxis play against Invictus? PRIVATE')).text()).trim().split('\n').map(JSON.parse);
assert.equal(requests,1);
assert.equal(toolEvents[0].stage,'web');
assert.equal(toolEvents.at(-1).final.via,'wiki');
assert(!JSON.stringify(toolEvents).includes('SEARCH:'));
assert.equal(toolEvents.at(-1).final.sources[0].url,'https://compdbd.fyi/Teams/Praxis');
env.AI.run=async(_,input)=>input.messages[0].content.includes('community wiki')
  ?bytes(sse({response:'Team Praxis merged [1].'})+'data: [DONE]\n')
  :bytes(sse({response:'Missing details.\n\nSE'})+sse({response:'ARCH: Praxis'})+'data: [DONE]\n');
const mixed=(await (await ask('How did Praxis play against Invictus?')).text()).trim().split('\n').map(JSON.parse);
assert(mixed.some(e=>e.reset&&e.stage==='web'));
assert.equal(mixed.at(-1).final.via,'wiki');
assert(!mixed.map(e=>e.delta).join('').includes('SEARCH'));
env.AI.run=async(_,input)=>input.messages[0].content.includes('community wiki')
  ?bytes(sse({response:'Team Praxis merged [1].'})+'data: [DONE]\n')
  :bytes(sse({response:'Missing details。SEARCH'})+sse({response:' Praxis'})+'data: [DONE]\n');
const inline=(await (await ask('How did Praxis play against Invictus?')).text()).trim().split('\n').map(JSON.parse);
assert.equal(inline.at(-1).final.via,'wiki');
assert(!JSON.stringify(inline).includes('SEARCH'));
const named=(await (await ask('请查社区 Wiki，Praxis 战队的前身和成立经过是什么？')).text()).trim().split('\n').map(JSON.parse);
assert.equal(named[0].stage,'web');
assert(named.some(e=>e.stage==='compare'));
console.log('Follow-up, topic switch, unavailable model and private search passed');
env.AI.run=async()=>({response:'CLARIFY'});
const ambiguous=await (await chat('What about him?',[{question:'Compare V1 and Momo',answer:'Both appeared in the archive.'}])).json();
assert.equal(ambiguous.unverified,true);
env.AI.run=async()=>({response:'Who is Zaka?'});
assert.equal((await (await chat('Who is V1?',history)).json()).unverified,true);
const {research}=await import('../worker/research.mjs');
const oldRoster=await research({env,query:'Praxis',question:'Who plays for Praxis now?',english:true,reply:r=>r});
assert.equal(oldRoster.unverified,true);
assert.match(oldRoster.answer,/couldn’t verify/);
assert.equal(oldRoster.sources.length,1);
console.log('Ambiguous pronouns, invented names and historical roster safeguards passed');
globalThis.fetch=async url=>{
  const target=new URL(url);
  assert.equal(target.origin,'https://deadbydaylight.wiki.gg');
  assert.equal(target.searchParams.get('gsrsearch'),'The Blight');
  assert(!target.href.includes('PRIVATE'));
  return Response.json({query:{pages:[{title:'Talbot Grimes',pageid:17801,extract:'The Blight.'}]}});
};
env.AI.run=async()=>({response:'The Blight [1].'});
const wiki=await research({env,question:'PRIVATE',query:'the blight',english:true,reply:r=>r});
assert.equal(wiki.sources[0].url,'https://deadbydaylight.wiki.gg/?curid=17801');
assert.ok(wiki.checkedAt);
console.log('Canonical game topic search and dated sources passed');
const patchHistory=[{question:'最新的游戏补丁改了什么？',answer:'Steam 官方公告'}];
const recalled=await (await chat('我刚刚问了什么',patchHistory)).json();
assert.match(recalled.answer,/最新的游戏补丁改了什么/);
const contextTurns=[{question:'Who is Momo?',answer:'Momo played at DBDLAN.'}];
let sawContext=false;
env.AI.run=async(_,input)=>{
  const body=JSON.parse(input.messages[1].content);
  if(input.messages[0].content.startsWith('Rewrite'))return {response:'How was Momo’s performance?'};
  assert.deepEqual(body.history,contextTurns);
  assert.equal(body.original,'How did he do?');
  assert.match(body.excerpt,/4k1/);
  sawContext=true;
  return {response:'Momo played Blight.'};
};
await (await chat('How did he do?',contextTurns)).text();
assert.ok(sawContext);
console.log('Original follow-up and earlier turns reach the answer model');
const recentTeams=await (await chat('ELysium, Praxis, INVICTUS的现在的队员',[{question:'V1现在在哪个队伍',answer:'Praxis'}])).json();
assert.match(recentTeams.answer,/Elysium · Doc.*Noah.*Xeno.*Praxis · 1lmarco.*Kekso.*V1（队长）.*Invictus · Dan.*Pedro.*Zaka/s);
assert.equal(recentTeams.sources.length,3);
assert(recentTeams.sources.every(s=>s.url.startsWith('https://discord.com/channels/')));
const recentPlayer=await (await ask('V1现在在哪个队伍')).json();
assert.match(recentPlayer.answer,/V1 · Praxis（队长）/);
const teamsEN=await (await ask('Current rosters of ELY, PRX and INV')).json();
assert.match(teamsEN.answer,/Elysium.*Praxis.*Aki \(sub\).*Invictus/s);
const {currentRosterAnswer}=await import('../src/data/knowledge/player-teams.mjs');
assert.match(currentRosterAnswer('lexzzy在哪个队伍').answer,/lexxzy · Elysium/);
assert.equal(currentRosterAnswer('Praxis 阵容',Date.parse('2026-12-26')).unverified,false);
assert.match(currentRosterAnswer('Praxis 阵容',Date.parse('2027-02-01')).answer,/待复核/);
assert.equal(currentRosterAnswer('Vol. 20 Praxis 阵容'),undefined);
assert.equal(currentRosterAnswer('AHL Invictus 阵容'),undefined);
console.log('Dated multi-team and individual affiliation lookups passed');
assert.match(currentRosterAnswer('Praxis 有谁').answer,/V1（队长）/);
