import {sourceVersion} from './source-version.mjs';
import {pool} from './pool.mjs';
import {track} from './monitor.mjs';
import archive from './issue.generated.json' with {type:'json'};
import {signedBody} from './auth.mjs';
import {translateBatch} from '../scripts/report-translation.mjs';

const reply = (value,status=200) => Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const queue = env => env.TRANSLATIONS.get(env.TRANSLATIONS.idFromName('reports'));

export async function draftRequest(request,env,model) {
  const body = await signedBody(request,'/api/translations');
  if (body instanceof Response) return body;
  let input;
  try { input = JSON.parse(body); } catch { return reply({error:'Invalid JSON'},400); }
  const {action,slug} = input ?? {};
  if (action!=='status' && (!['read','run'].includes(action) || !/^[-a-z0-9]{1,80}$/.test(slug ?? ''))) return reply({},400);
  return queue(env).fetch('https://internal/',{method:'POST',body:JSON.stringify({action,slug,model})});
}

export async function runQueue(env,model) {
  if (!archive.queue.length) return;
  const response = await queue(env).fetch('https://internal/',{method:'POST',body:JSON.stringify({action:'next',model})});
  if (!response.ok) throw Error('Translation incomplete: '+response.status);
}

export function plan(issue) {
  const lines=[issue.title];
  const layout=issue.blocks.map(block=>{
    if(block.type==='image') return lines.push(block.alt || issue.title)-1;
    if(block.type==='heading') return lines.push(block.nodes.map(n=>n.text).join(''))-1;
    return block.nodes.map(n=>lines.push(n.text)-1);
  });
  const batches=[];
  let size=0;
  for(const [id,text] of lines.entries()) {
    if(!/\p{Script=Han}/u.test(text)) continue;
    if(/^[^\s]+的空间$/.test(text)){lines[id]=text.slice(0,-3);continue;}
    if(!batches.length || size+text.length>1050 || batches.at(-1).length>=14){
      batches.push([]);size=0;
    }
    batches.at(-1).push(id);size+=text.length;
  }
  return {lines,layout,batches};
}

export async function queueStatus(env) {
  const r=await queue(env).fetch('https://internal/',{method:'POST',body:JSON.stringify({action:'status'})});
  if(!r.ok)throw Error('Queue unavailable');
  return r.json();
}

export class TranslationQueue {
  constructor(ctx,env) {this.store=ctx.storage;this.env=env;this.ai=pool(env,'translate');}

  async describe(issue){
    const {slug}=issue,version=await sourceVersion(issue);
    const draft=await this.store.get('draft:'+slug);
    const progress=await this.store.get(version);
    const ready=draft?.version===version;
    return {slug,version,draftVersion:draft?.version,status:ready?'ready':progress?.reason?'retry':draft?'stale':'pending',
      since:progress?.since,remaining:ready?0:progress?.pending.length??plan(issue).batches.length,
      failures:progress?.failures||0,nextRetry:progress?.nextRetry,reason:progress?.reason,last:progress?.last||0};
  }

  async fetch(request) {
    const {action,model,slug}=await request.json();
    if(action==='status'){
      const jobs=await Promise.all(archive.queue.map(i=>this.describe(i)));
      const counter=await this.store.get('budget');
      return reply({jobs,waiting:jobs.filter(j=>j.status!=='ready').length,
        calls:counter?.day===new Date().toISOString().slice(0,10)?counter.used:0});
    }
    const issues=archive.queue.filter(i=>!slug||i.slug===slug);
    if(action==='read'){
      if(!issues.length)return reply({status:archive.metadata[slug]?.published?'published':'not queued'});
      const info=await this.describe(issues[0]);
      return reply(info.status==='ready'?await this.store.get('draft:'+slug):info);
    }
    if(this.busy)return reply({status:'busy'},409);
    this.busy=true;
    try {
      const jobs=[];
      for(const issue of issues){
        const info=await this.describe(issue);
        if(info.status==='ready')continue;
        const {lines,layout,batches}=plan(issue);
        const progress=await this.store.get(info.version)??{done:{},pending:batches};
        if(!progress.since){
          progress.since=Date.now();
          await this.store.put(info.version,progress);
        }
        if(action==='next'&&progress.nextRetry>Date.now())continue;
        jobs.push({issue,lines,layout,progress,key:info.version});
      }
      jobs.sort((a,b)=>(a.progress.last||0)-(b.progress.last||0));
      const failed=[],ready=[];
      let calls=0,limited=false;
      while(jobs.length&&calls<5){
        const job=jobs.shift();
        const {issue,lines,layout,progress,key}=job;
        if(progress.pending.length){
          const day=new Date().toISOString().slice(0,10);
          const counter=await this.store.get('budget');
          const used=counter?.day===day?counter.used:0;
          if(used>=12){limited=true;break;}
          if(this.env.MONITOR){
            const monitor=this.env.MONITOR.get(this.env.MONITOR.idFromName('archive'));
            const budget=await monitor.fetch('https://internal/batch-budget');
            if(!budget.ok){limited=true;break;}
          }
          const ids=progress.pending[0];
          await this.store.put('budget',{day,used:used+1});
          calls++;
          progress.last=Date.now();
          try {
            let provider;
            const ai={run:async (...args)=>{
              const result=await this.ai.run(...args);
              provider=result.model||model;
              return result;
            }};
            const translated=await translateBatch(ai,model,ids.map(id=>lines[id]));
            progress.models=[...new Set([...(progress.models||[]),provider])];
            ids.forEach((id,i)=>progress.done[id]=translated[i]);
            progress.pending.shift();
            progress.failures=0;
            delete progress.reason;
            delete progress.nextRetry;
          } catch(error) {
            const format=error instanceof SyntaxError||/^(Missing|Changed|Check)/.test(error.message);
            if(ids.length>1&&format){
              const mid=Math.ceil(ids.length/2);
              progress.pending.splice(0,1,ids.slice(0,mid),ids.slice(mid));
            }
            progress.failures=(progress.failures||0)+1;
            progress.nextRetry=Date.now()+Math.min(24,2**Math.min(5,progress.failures))*3600000;
            progress.reason=format?'译文格式或内容校验失败':error.message==='AI timeout'?'模型超时':'模型服务异常';
            await this.store.put(key,progress);
            failed.push({slug:issue.slug,reason:progress.reason,nextRetry:progress.nextRetry});
            await track(this.env,{type:'draft',slug:issue.slug,error:progress.reason});
            continue;
          }
          await this.store.put(key,progress);
        }
        if(progress.pending.length){jobs.push(job);continue;}
        const read=id=>progress.done[id]??lines[id];
        const draft=layout.map(entry=>Array.isArray(entry)?entry.map(read):read(entry));
        await this.store.put('draft:'+issue.slug,{version:key,slug:issue.slug,title:read(0),draft,model:progress.models?.join(', ')||model,status:'ready'});
        await this.store.delete(key);
        await track(this.env,{type:'draft',slug:issue.slug});
        ready.push(issue.slug);
      }
      const status=failed.length?'retry':limited?'daily limit':jobs.length?'partial':ready.length?'ready':'idle';
      return reply({status,ready,failed,calls},failed.length?503:200);
    }finally{this.busy=false;}
  }
}
