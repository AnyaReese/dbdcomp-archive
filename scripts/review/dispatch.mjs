// Used by both the local fast path and the independent Actions schedule.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const repo='AnyaReese/dbdcomp-archive';
const gh=(...args)=>execFileSync('gh',[...args,'--repo',repo],{encoding:'utf8',timeout:20000});
export async function dispatch(get=fetch,run=gh){
  const response=await get('https://dbdcomp-editions.anyalin.workers.dev/vol-20?sync',{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Edition feed '+response.status);
  const {id}=await response.json();
  if(!id||!/^(?:live-\d+|[a-f\d-]{36})$/.test(id))return;
  const marker=await get('https://anyareese.me/dbdcomp-archive/review-version.json?t='+Math.floor(Date.now()/60000),{signal:AbortSignal.timeout(8000)});
  if(marker.ok&&(await marker.json()).id===id)return;
  if(!marker.ok&&marker.status!==404)throw Error('Site '+marker.status);
  const runs=JSON.parse(run('run','list','--workflow','deploy.yml','--branch','main','--limit','30','--json','displayTitle,status'));
  if(runs.some(r=>r.displayTitle==='review-'+id||r.status!=='completed'))return;
  run('workflow','run','deploy.yml','--ref','main','-f','sync=false','-f','release='+id);
  return id;
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await dispatch();
