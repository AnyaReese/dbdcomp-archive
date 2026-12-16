// Only compact, public workflow metadata is returned. Never proxy a caller-supplied URL.
const base='https://api.github.com/repos/AnyaReese/dbdcomp-archive/actions/';
const runs='workflows/deploy.yml/runs?branch=main&per_page=30';
async function read(path) {
  const r=await fetch(base+path,{headers:{'User-Agent':'DBDCOMP-Health','Accept':'application/vnd.github+json'},
    redirect:'manual',signal:AbortSignal.timeout(6000),cf:{cacheTtl:120,cacheEverything:true}});
  if(!r.ok) throw Error('GitHub HTTP '+r.status);
  return r.json();
}

export async function workflowData(get=read){
  const result={};
  const list=async path=>{
    const rows=(await get(path)).workflow_runs.map(({id,event,status,created_at,conclusion,html_url})=>
      ({id,event,status,created_at,conclusion,html_url}));
    result[path]={workflow_runs:rows};
    return rows;
  };
  const rows=await list(runs);
  if(rows.filter(r=>r.event==='schedule'&&r.status==='completed').length<2){
    const extra=await list('workflows/deploy.yml/runs?branch=main&event=schedule&per_page=5');
    result['workflows/deploy.yml/runs?branch=main&event=schedule&per_page=1']={workflow_runs:extra.slice(0,1)};
    for(const row of extra)if(!rows.some(r=>r.id===row.id))rows.push(row);
  }
  const completed=rows.filter(r=>r.status==='completed');
  for(const r of new Set([completed[0],completed.find(r=>r.event==='schedule')])) {
    if(!r||r.conclusion==='success')continue;
    const path='runs/'+r.id+'/jobs';
    result[path]={jobs:(await get(path)).jobs.map(({name,steps})=>({name,steps:steps?.map(({name,conclusion})=>({name,conclusion}))}))};
  }
  const scheduled=completed.filter(r=>r.event==='schedule');
  const sync={failures:0};
  for(const r of scheduled){
    if(r.conclusion==='success'){sync.lastSuccess=r.created_at;break;}
    const path='runs/'+r.id+'/jobs';
    if(!result[path]&&sync.failures>=2)break;
    const jobs=result[path]?.jobs??(await get(path)).jobs;
    const step=jobs.flatMap(j=>j.steps||[]).find(s=>s.name.includes('Discover and import'));
    if(step?.conclusion==='success'){sync.lastSuccess=step.completed_at||r.created_at;break;}
    if(step?.conclusion!=='failure')break;
    sync.failures++;
  }
  result.sync=sync;
  return result;
}
