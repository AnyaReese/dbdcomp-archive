import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {audit,prioritize,stale,day} from '../src/data/knowledge/freshness.mjs';
import {update,report,readMonitor} from '../worker/monitor.mjs';
const gas={};runInNewContext(readFileSync('ops/Health.gs','utf8'),gas);
const now=Date.parse('2026-12-21T10:00Z');
assert(!stale('2026-11-21',now));assert(stale('2026-11-20',now));
assert.equal(prioritize([{date:'2026-09-01'},{date:'2026-12-20'}],now)[0].date,'2026-12-20');
assert.equal(audit({teams:[],organisations:[]},['A','B'].map(team=>({handle:'x',team,date:'2026-12-01',event:'s'})),now).conflicts,1);
const state={days:{},start:now-18*day,errors:{},failures:0};
for(const e of [{type:'ask',miss:true},{type:'view'},{type:'draft',slug:'test'}])update(state,e,now-day);
for(let i=0;i<3;i++)update(state,{type:'ai',ok:false},now);
update(state,{type:'draft',slug:'vol-21',error:'format'},now);
const data=report(state,now);assert.equal(data.week.misses,1);assert.equal(data.week.views,1);
assert.equal(data.week.translated,1);assert.equal(data.week.from,'2026-12-14');
data.today.neurons=8200;
const flags=gas.findings(data,now);
assert(flags.ai&&flags.quota&&flags['draft-vol-21']&&flags.cron);
const h={};assert.equal(gas.notices(h,{ai:'failed'},now).length,1);
assert.equal(gas.notices(h,{ai:'failed'},now+day-1).length,0);
assert.equal(gas.notices(h,{ai:''},now+day).length,1);
assert.equal(gas.notices(h,{ai:''},now+day+1).length,0);
assert(gas.weekly(data,flags).includes('浏览量 1'));
const failed=gas.githubStatus(now,url=>url.endsWith('jobs')?{jobs:[{name:'build',steps:[{name:'Discover and import new issues',conclusion:'failure'}]}]}:{workflow_runs:[{id:1,event:'schedule',created_at:new Date(now-day*2),html_url:'log',status:'completed',conclusion:'failure'}]});
assert(failed.sync&&failed.schedule);
assert.notEqual((await readMonitor(new Request('https://example.org/api/monitor'),{})).status,200);
console.log('Freshness, conflicts, weekly totals, alerts, recovery, authorization and missed sync checks passed');

// Run the entire Apps Script entry point without contacting Google or sending mail.
const props={active:'yes',token:'test',recipient:'test@example.invalid',week:'2026-12-13'};
const sent=[];
const snapshot={...data,cron:now,rulesAt:now,today:{},errors:{},failures:0,
  kb:{teams:[],events:[],conflicts:0},translations:{waiting:1,calls:2,jobs:[{slug:'late',since:now-day,status:'pending'}]},
  github:{'workflows/deploy.yml/runs?branch=main&per_page=30':{workflow_runs:[
    {event:'schedule',created_at:new Date(now),status:'completed',conclusion:'success'}]}}};
Object.assign(gas,{
  Date:class extends Date{static now(){return now;}},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  PropertiesService:{getScriptProperties:()=>({getProperties:()=>({...props}),setProperty:(key,v)=>props[key]=v})},
  Session:{getEffectiveUser:()=>({getEmail:()=>props.recipient})},
  MailApp:{sendEmail:m=>sent.push(m)},
  UrlFetchApp:{fetch:url=>({getResponseCode:()=>200,getContentText:()=>url.endsWith('/api/monitor')?JSON.stringify(snapshot):'DBDCOMP'})}
});
gas.checkArchive();gas.checkArchive();
assert.equal(sent.length,2);
assert(sent[0].body.includes('late'));
assert(sent[1].subject.includes('Weekly Report')&&sent[1].body.includes('待译 1 篇'));
snapshot.translations.jobs=[];
gas.checkArchive();gas.checkArchive();
assert.equal(sent.length,3);assert(sent[2].subject.includes('已恢复'));
console.log('Weekly delivery, queue alert deduplication and recovery passed locally');
const metrics={days:{},failures:0};
update(metrics,{type:'ai',task:'extract',ms:123,limited:true,ok:false},now);
assert.deepEqual(report(metrics,now).today.tasks.extract,{calls:1,errors:1,limited:1,ms:123,neurons:0});
const {ArchiveMonitor}=await import('../worker/monitor.mjs');
const m=new ArchiveMonitor({blockConcurrencyWhile:fn=>fn(),storage:{get:async()=>metrics}},{});
const checkBudget=async()=> (await m.fetch(new Request('https://internal/batch-budget'))).status;
metrics.days[new Date().toISOString().slice(0,10)]={neurons:8000};
assert.equal(await checkBudget(),429);
metrics.days={};
assert.equal(await checkBudget(),204);
assert(gas.findings({...snapshot,github:{sync:{failures:2}}},now).repeatedSync);
