import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {visitTokens} from '../src/scripts/visits.mjs';
import {ArchiveViews,recordView} from '../worker/views.mjs';
import {update} from '../worker/monitor.mjs';
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE views (id INTEGER PRIMARY KEY,total INTEGER NOT NULL); INSERT INTO views VALUES (1,42)');
let alarm=null;
const counter=new ArchiveViews({storage:{getAlarm:()=>alarm,setAlarm:t=>alarm=t,sql:{exec(query,...args){
  const stmt=db.prepare(query);
  if(stmt.columns().length)return {toArray:()=>stmt.all(...args)};
  return {rowsWritten:stmt.run(...args).changes};
}}}});
const state={days:{}};
const binding=fetch=>({idFromName:n=>n,get:()=>({fetch})});
const env={VIEW_LIMITER:{limit:async()=>({success:true})},
  VIEWS:binding((url,options)=>counter.fetch(new Request(url,options))),
  MONITOR:binding((_,{body})=>{update(state,JSON.parse(body),Date.now());return new Response(null,{status:204});})};
const browser=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};};
const a=browser(),b=browser();
const origin='https://anyareese.me';
const now=Date.parse('2026-12-16T23:50Z');
let time=now;
Date.now=()=>time;
async function hit(storage=a,path='/',agent='Mozilla/5.0',site=origin){
  const body=storage?JSON.stringify(visitTokens(storage,path,time)):undefined;
  if(body)assert.deepEqual(Object.keys(JSON.parse(body)),['visitor','page']);
  const response=await recordView(new Request('https://example.test/api/views',{method:body?'POST':'GET',headers:{Origin:site,'User-Agent':agent},body}),env);
  return response.ok?response.json():response.status;
}
assert.deepEqual(await hit(null),{total:42,today:0});
assert.deepEqual(await hit(),{total:43,today:1});
for(let i=0;i<10;i++)assert.deepEqual(await hit(a,'/index.html'),{total:43,today:1});
assert.deepEqual(await hit(a,'/en/'),{total:44,today:1});
assert.deepEqual(await hit(b),{total:45,today:2});
assert.deepEqual(await hit(browser(),'/','Googlebot'),{total:45,today:2});
assert.equal(await hit(b,'/','Mozilla','http://localhost:4337'),403);
time+=10*60000;
await counter.alarm();
assert.deepEqual(await hit(),{total:45,today:1});
time=now+1799999;
assert.equal((await hit()).total,45);
time++;
assert.deepEqual(await hit(),{total:46,today:1});
assert.equal(state.days['2026-12-16'].views,3);
assert.equal(state.days['2026-12-16'].visitors,2);
assert.equal(state.days['2026-12-17'].views,1);
assert.equal(state.days['2026-12-17'].visitors,1);
console.log('Existing total, duplicate refresh, pages, browsers, UTC rollover, bots and monitor passed');
