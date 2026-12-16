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
  if (!['read','run'].includes(action) || !/^[-a-z0-9]{1,80}$/.test(slug ?? '')) return reply({},400);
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

async function version(issue) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(issue)));
  return issue.slug+':'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

export class TranslationQueue {
  constructor(ctx,env) {this.store=ctx.storage;this.env=env;this.ai=pool(env,'translate');}
  async fetch(request) {
    const {action,model,slug}=await request.json();
    if(action==='read') return reply(await this.store.get('draft:'+slug) ?? {status:'pending'});
    if(this.busy) return reply({status:'busy'},409);
    this.busy=true;
    try {
      for(const issue of archive.queue) {
        if(slug && issue.slug!==slug) continue;
        const key=await version(issue);
        if((await this.store.get('draft:'+issue.slug))?.version===key) continue;
        const {lines,layout,batches}=plan(issue);
        const progress=await this.store.get(key) ?? {done:{},pending:batches};
        // Persist after each call. A failed batch is subdivided on the next run.
        for(let call=0;progress.pending.length && call<5;call++) {
          const day=new Date().toISOString().slice(0,10);
          const counter=await this.store.get('budget');
          const used=counter?.day===day?counter.used:0;
          if(used>=12) return reply({status:'daily limit'});
          const ids=progress.pending[0];
          await this.store.put('budget',{day,used:used+1});
          try {
            const ai={run:async (...args)=>{
              const result=await this.ai.run(...args);
              progress.models=[...new Set([...(progress.models||[]),result.model||model])];
              return result;
            }};
            const translated=await translateBatch(ai,model,ids.map(id=>lines[id]));
            ids.forEach((id,i)=>progress.done[id]=translated[i]);
            progress.pending.shift();
          } catch(error) {
            if(ids.length>1 && (error instanceof SyntaxError || /Missing|Changed|Check/.test(error.message))) {
              const mid=Math.ceil(ids.length/2);
              progress.pending.splice(0,1,ids.slice(0,mid),ids.slice(mid));
            }
            await this.store.put(key,progress);
            const reason=error instanceof SyntaxError?'返回格式错误':error.message==='AI timeout'?'模型超时':
              /^(Missing|Changed|Check)/.test(error.message)?error.message.slice(0,90):'模型服务异常';
            await track(this.env,{type:'draft',slug:issue.slug,error:reason});
            return reply({status:'retry',batch:ids,reason},503);
          }
          await this.store.put(key,progress);
        }
        if(progress.pending.length) return reply({status:'partial'});
        const read=id=>progress.done[id]??lines[id];
        const draft=layout.map(entry=>Array.isArray(entry)?entry.map(read):read(entry));
        await this.store.put('draft:'+issue.slug,{version:key,slug:issue.slug,title:read(0),draft,model:progress.models?.join(', ')||model,status:'ready'});
        await track(this.env,{type:'draft',slug:issue.slug});
        await this.store.delete(key);
        return reply({status:'ready',slug:issue.slug});
      }
      return reply({status:'idle'});
    } finally {this.busy=false;}
  }
}
