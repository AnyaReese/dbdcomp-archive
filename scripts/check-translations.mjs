import assert from 'node:assert/strict';
import {checkPair,glossary,translateBatch} from './report-translation.mjs';
import {plan,TranslationQueue} from '../worker/translations.mjs';
import worker from '../worker/index.mjs';
import archive from '../worker/issue.generated.json' with {type:'json'};

assert.equal(glossary('老杨 叮当')['老杨'],'Doctor');
assert.equal(glossary('叮当')['叮当'],'Wraith');
assert.throws(()=>checkPair('BO4 老杨','BO4 Wraith'));
await translateBatch({run:async(_,input)=>{
  const {glossary:terms}=JSON.parse(input.messages[1].content);
  assert.deepEqual([terms['金木'],terms['迈尔斯']],['Ghoul','Myers']);
  return {response:'["BO5 Ghoul, Myers"]'};
}},'test',['BO5 金木 迈尔斯']);
assert.throws(()=>checkPair('3s1f','5s4f'));
assert.throws(()=>checkPair('原文 https://example.org','Original'));
await assert.rejects(translateBatch({run:async()=>({response:'[]'})},'test',['标题']));
const req=new Request('https://test/api/translations',{method:'POST'});
assert.equal((await worker.fetch(req,{})).status,401);
const issue={slug:'fixture',title:'标题',blocks:[
  {type:'paragraph',nodes:[{text:'比赛'},{text:'IGN'},{text:'链接',type:'link'}]},
  {type:'image',alt:'封面'},{type:'heading',nodes:[{text:'标题'}]}
]};
assert.equal(plan(issue).batches.length,1);
archive.queue=[issue];
const store=new Map();
store.put=store.set;
let calls=0;
const q=new TranslationQueue({storage:store},{AI:{run:async(model,{messages})=>{
  const {lines}=JSON.parse(messages[1].content);
  return {response:JSON.stringify(++calls===1?[]:lines.map(line=>'EN '+line))};
}}});
const run=async action=>(await q.fetch(new Request('https://internal/',{method:'POST',body:JSON.stringify({action,model:'test',slug:'fixture'})}))).json();
assert.equal((await run('run')).status,'retry');
assert.equal((await run('read')).status,'retry');
assert.equal((await run('run')).status,'ready');
assert.deepEqual((await run('read')).draft,[['EN 比赛','IGN','EN 链接'],'EN 封面','EN 标题']);
assert.equal((await run('next')).status,'idle');
assert.equal(calls,3);
console.log('Translation glossary, signature gate, draft layout, retries and deduplication OK');
// A broken first report must not starve another report or expose an old draft.
const first={slug:'broken',title:'坏稿',blocks:[]};
const second={slug:'healthy',title:'好稿',blocks:[]};
archive.queue=[first,second];
const scheduler=async (action,slug)=>(await q.fetch(new Request('https://internal/',{method:'POST',body:JSON.stringify({action,model:'test',slug})}))).json();
let attempts=0;
q.ai={run:async(_,input)=>{
  const {lines}=JSON.parse(input.messages[1].content);
  if(lines[0]==='坏稿'){attempts++;throw Error('offline');}
  return {response:JSON.stringify(lines.map(()=> 'Good report'))};
}};
const round=await scheduler('next');
assert.equal(round.failed[0].slug,'broken');
assert.deepEqual(round.ready,['healthy']);
await scheduler('next');
assert.equal(attempts,1);
assert.equal((await scheduler('status')).waiting,1);
assert.equal((await scheduler('read','healthy')).status,'ready');
second.title='修订版';
const outdated=await scheduler('read','healthy');
assert.equal(outdated.status,'stale');
assert(!('draft' in outdated));
assert.notEqual(outdated.version,outdated.draftVersion);
await scheduler('next');
assert.equal((await scheduler('read','healthy')).status,'ready');
first.title='修复';
store.set('budget',{day:new Date().toISOString().slice(0,10),used:12});
assert.equal((await scheduler('next')).status,'daily limit');
assert.equal((await scheduler('read','broken')).status,'pending');
store.set('budget',{day:'2020-01-01',used:12});
assert.equal((await scheduler('next')).status,'ready');
console.log('Fair scheduling, retry delay, version rejection and daily rollover OK');
