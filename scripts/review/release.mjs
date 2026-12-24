const site='https://anyareese.me/dbdcomp-archive/';
export function selection(state){
  // Existing publications predate the queue.
  return state.delivery??(state.live?{id:'live-'+state.live,at:state.versions.find(v=>v.id===state.live)?.at}:null);
}
export async function status(job,live,get=fetch){
  if(!job)return null;
  const read=async url=>{
    const r=await get(url,{headers:{'User-Agent':'DBDCOMP-review'},redirect:'manual',signal:AbortSignal.timeout(4500)});
    if(!r.ok)throw Error(String(r.status));
    return r.json();
  };
  const timeout=Date.now()-job.at>15*60000;
  try{
    const marker=await read(site+'review-version.json?t='+Math.floor(Date.now()/15000));
    if(marker.id===job.id&&marker.live===!!live){
      const page=await get(site+'en/issues/vol-20/?release='+job.id,{redirect:'manual',signal:AbortSignal.timeout(4500)});
      await page.body?.cancel();
      if(page.status===(live?200:404))return {phase:live?'已上线':'已撤回'};
    }
  }catch{}
  const base='https://api.github.com/repos/AnyaReese/dbdcomp-archive/actions/';
  try{
    const {workflow_runs}=await read(base+'workflows/deploy.yml/runs?event=workflow_dispatch&branch=main&per_page=10');
    const run=workflow_runs.find(r=>r.display_title==='review-'+job.id);
    if(run&&run.status!=='completed')return {phase:'发布中',reason:'网站正在构建'};
    if(run&&run.conclusion!=='success'){
      let reason='部署任务 '+run.conclusion;
      try{
        const {jobs}=await read(base+'runs/'+run.id+'/jobs');
        const failed=jobs.find(j=>j.conclusion==='failure');
        if(failed)reason=failed.name+' / '+(failed.steps?.find(s=>s.conclusion==='failure')?.name||'执行失败');
      }catch{}
      return {phase:'发布失败',reason,run:run.id};
    }
  }catch{}
  return timeout?{phase:'同步超时',reason:'超过 15 分钟未能验证网站版本，请检查部署记录。'}:{phase:'发布中',reason:'等待网站同步并核对版本'};
}
