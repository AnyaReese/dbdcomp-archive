import {collect,wrongLanguage} from './stream.mjs';
import {reserve} from './budget.mjs';
import {workflowData} from './github.mjs';
import archive from './issue.generated.json' with {type:'json'};
import directory from '../src/data/knowledge/directory.json' with {type:'json'};
import records from '../src/data/knowledge/player-records.json' with {type:'json'};
import vol18 from '../src/data/knowledge/vol-18.json' with {type:'json'};
import {audit,day} from '../src/data/knowledge/freshness.mjs';
import {signedBody} from './auth.mjs';

const date = t => new Date(t).toISOString().slice(0,10);
const stub = env => env.MONITOR.get(env.MONITOR.idFromName('archive'));
const json = data => Response.json(data,{headers:{'Cache-Control':'no-store'}});
export async function track(env,event) {
  if(!env.MONITOR) return;
  try {
    const response=await stub(env).fetch('https://internal/event',{method:'POST',body:JSON.stringify(event)});
    if(!response.ok) throw Error();
  } catch { console.error('Monitor event unavailable',event.type); }
}

// Only a digest of the read-only monitor key belongs in the repository.
export async function readMonitor(request,env,queueStatus) {
  const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(token && request.method==='GET') {
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    const fingerprint=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    if(fingerprint!==env.MONITOR_KEY_SHA256) return new Response(null,{status:403});
  } else {
    const result=await signedBody(request,'/api/monitor');
    if(result instanceof Response) return result;
  }
  const summary=await stub(env).fetch('https://internal/summary');
  if(!summary.ok || !env.VIEWS) return summary;
  const data=await summary.json();
  try {
    const counter=env.VIEWS.get(env.VIEWS.idFromName('archive'));
    const result=await counter.fetch('https://counter.internal/total');
    if(result.ok){const counts=await result.json();data.total=counts.total;data.visitorsToday=counts.today;}
  } catch { /* Other checks remain available during a counter outage. */ }
  if(queueStatus && env.TRANSLATIONS){
    try { data.translations=await queueStatus(env); }
    catch { data.translationCheckFailed=true; }
  }
  try {
    const page=await fetch('https://anyareese.me/dbdcomp-archive/archive-version.json?check='+Math.floor(Date.now()/300000),{redirect:'manual',signal:AbortSignal.timeout(3000)});
    if(page.ok){
      const {revision,latestId,slug}=await page.json();
      if(/^[a-f0-9]{40}$/.test(revision)&&/^\d+$/.test(latestId))data.pages={revision,latestId,slug};
    }
  }catch{ /* Keep independent checks available. */ }
  try { data.github=await workflowData(); }
  catch(error){ data.githubError=/^GitHub HTTP [0-9]+$/.test(error.message)?error.message:(error.name+' '+error.message.slice(0,90)); }
  return json(data);
}

// Request-level estimates for this Worker only. Never retain prompt or response text.
export function meteredAI(env,timeout=60000,task='ask',send,english,firstTimeout) {
  return {async run(model,options) {
    const start=Date.now();
    let timer,first;
    const abort=new AbortController();
    try {
      const run=async()=>{
        const response=await env.AI.run(model,send?{...options,stream:true}:options);
        if(!send||!response?.getReader)return response;
        return collect(response,'cloudflare',delta=>{
          clearTimeout(first);send({delta});
        },abort.signal,english);
      };
      const result=await Promise.race([run(),new Promise((_,reject)=>{
        const expire=()=>{const error=new Error('AI timeout');abort.abort(error);reject(error);};
        timer=setTimeout(expire,timeout);
        if(send&&firstTimeout)first=setTimeout(expire,firstTimeout);
      })]);
      if(!(result?.choices?.[0]?.message?.content??result?.response)?.trim()) throw Error('Empty AI result');
      if(wrongLanguage(result.choices?.[0]?.message?.content??result.response,english))throw Error('Wrong language');
      const usage=result.usage;
      const neurons=model==='@cf/google/gemma-4-26b-a4b-it' && Number.isFinite(usage?.prompt_tokens) && Number.isFinite(usage?.completion_tokens)
        ? (usage.prompt_tokens*9091+usage.completion_tokens*27273)/1e6 : null;
      await track(env,{type:'ai',task,ms:Date.now()-start,ok:true,neurons});
      return result;
    } catch(error) {
      await track(env,{type:'ai',task,ms:Date.now()-start,limited:error.status===429||/429|rate limit/i.test(error.message),ok:false,reason:error.message==='AI timeout'?'timeout':'provider'});
      throw error;
    } finally {clearTimeout(timer);clearTimeout(first);}
  }};
}

export function update(state,event,now) {
  const today=date(now);
  const row=state.days[today]??={views:0,asks:0,misses:0,translated:0,reports:0,guides:0,neurons:0,unknown:0};
  for(const key of Object.keys(state.days)) if(key<date(now-28*day)) delete state.days[key];
  switch(event.type) {
    case 'route': row[event.name]=(row[event.name]||0)+1;break;
    case 'view':
      if(event.counted!==false)row.views++;
      if(event.unique)row.visitors=(row.visitors??0)+1;
      break;
    case 'ask': row.asks++; if(event.miss) row.misses++; break;
    case 'ai': {
      row.tasks??={};
      const metric=row.tasks[event.task||'ask']??={calls:0,errors:0,limited:0,ms:0,neurons:0};
      metric.calls++;
      metric.ms+=event.ms||0;
      metric.neurons+=event.neurons||0;
      if(!event.ok)metric.errors++;
      if(event.limited)metric.limited++;
      state.failures=event.ok?0:state.failures+1;
      if(!event.ok) state.reason=event.reason;
      if(event.neurons==null) row.unknown++; else row.neurons+=event.neurons;
      break;
    }
    case 'cron': state.cron=now;break;
    case 'draft':
      if(event.error) state.errors[event.slug]=event.error;
      else {delete state.errors[event.slug];row.translated++;}
      break;
    case 'inventory':
      for(const key of ['reports','guides']){
        if(state[key]) row[key]+=event[key].filter(id=>!state[key].includes(id)).length;
        state[key]=event[key];
      }
      for(const slug of Object.keys(state.errors)) if(!event.queue.includes(slug)) delete state.errors[slug];
      break;
    case 'rules': state.rules=event;state.rulesAt=now;break;
  }
}

export function report(state,now) {
  const midnight=Math.floor(now/day)*day;
  const monday=midnight-((new Date(now).getUTCDay()+6)%7)*day;
  const sum=(end,key)=>Array.from({length:7},(_,i)=>state.days[date(end-(i+1)*day)]?.[key]||0).reduce((a,b)=>a+b,0);
  const week={from:date(monday-7*day),to:date(monday-day),partial:state.start>monday-7*day,
    previous:state.start>monday-14*day?null:sum(monday-7*day,'views')};
  for(const k of ['views','asks','misses','translated','reports','guides','neurons','unknown']) week[k]=sum(monday,k);
  const kb=audit(directory,[...records,...vol18.playerRecords.map(r=>({...r,date:vol18.publishedAt.slice(0,10)}))],now);
  return {pool:state.pool,start:state.start,cron:state.cron,rulesAt:state.rulesAt,rules:state.rules,errors:state.errors,
    failures:state.failures,reason:state.reason,today:state.days[date(now)]??{},days:state.days,week,kb};
}

export class ArchiveMonitor {
  constructor(ctx,env){this.ctx=ctx;this.env=env;}
  async fetch(request){
    const event=request.method==='POST'?await request.json():null;
    return this.ctx.blockConcurrencyWhile(async()=>{
      const now=Date.now();
      const state=await this.ctx.storage.get('metrics')??{start:now,days:{},failures:0,errors:{}};
      if(new URL(request.url).pathname==='/batch-budget'){
        const used=state.days[date(now)]?.neurons||0;
        return new Response(null,{status:used>=8000?429:204});
      }
      if(new URL(request.url).pathname==='/reserve'){
        const tier=event.tier;
        const limit=tier==='free'?Number(this.env.GEMINI_DAILY_CALLS??40):Number(this.env.PAID_MONTHLY_CENTS??0);
        if(!['paid','free'].includes(tier)||!reserve(state,now,tier,limit))return new Response(null,{status:429});
        await this.ctx.storage.put('metrics',state);
        return new Response(null,{status:204});
      }
      const reports=Object.keys(archive.metadata),guides=archive.guideIds;
      if(!state.reports || event?.type==='cron' || !event)
        update(state,{type:'inventory',reports,guides,queue:archive.queue.map(i=>i.slug)},now);
      if(event) update(state,event,now);
      await this.ctx.storage.put('metrics',state);
      return event?new Response(null,{status:204}):json(report(state,now));
    });
  }
}

export async function checkRules(env) {
  const changes=[],unavailable=[];
  for(const rule of archive.rules){
    try {
      const url=new URL(rule.source);
      if(url.origin!=='https://balancedbydaylight.com')throw Error();
      const r=await fetch(url,{signal:AbortSignal.timeout(7500),redirect:'manual'});
      if(!r.ok)throw Error();
      const version=Number((await r.json()).Version);
      if(!version)throw Error();
      if(version!==Number(rule.version))changes.push(rule.name+' ('+rule.version+' → '+version+')');
    }catch{unavailable.push(rule.name);}
  }
  await track(env,{type:'rules',changes,unavailable});
}
