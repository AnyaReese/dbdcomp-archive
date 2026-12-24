// Standalone private Apps Script. Only the installing Google account receives email.
function install() {
  const store = PropertiesService.getScriptProperties();
  const address = Session.getEffectiveUser().getEmail();
  if (!address || (store.getProperty('recipient') && store.getProperty('recipient') !== address)) throw Error('Check Google account');
  const token = store.getProperty('token') || (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
  store.setProperties({token,recipient:address});
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,token)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
  console.log('MONITOR_KEY_SHA256 = '+digest);
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='checkArchive'))
    ScriptApp.newTrigger('checkArchive').timeBased().atHour(0).everyDays(1).create();
}

const site = 'https://anyareese.me/dbdcomp-archive/';
const monitor = 'https://dbdcomp-archive-api.anyalin.workers.dev/api/monitor';
const actions = 'https://api.github.com/repos/AnyaReese/dbdcomp-archive/actions/';
const workflow = 'https://github.com/AnyaReese/dbdcomp-archive/actions/workflows/deploy.yml';
const dayMs = 86400000;
function getData(url,token) {
  const r=UrlFetchApp.fetch(url,{muteHttpExceptions:true,followRedirects:false,
    headers:token?{Authorization:'Bearer '+token}:{Accept:'application/json'}});
  if(r.getResponseCode()!==200) throw Error('HTTP '+r.getResponseCode());
  return JSON.parse(r.getContentText());
}

function githubStatus(now,read) {
  const runs=read(actions+'workflows/deploy.yml/runs?branch=main&per_page=30').workflow_runs;
  const scheduled=runs.find(r=>r.event==='schedule') ||
    read(actions+'workflows/deploy.yml/runs?branch=main&event=schedule&per_page=1').workflow_runs[0];
  const state={schedule:!scheduled || now-Date.parse(scheduled.created_at)>dayMs?'B 站定时同步超过 24 小时未启动。 '+workflow:''};
  const latest=runs.find(r=>r.status==='completed');
  const sync=runs.find(r=>r.event==='schedule' && r.status==='completed');
  for(const r of new Set([latest,sync])){
    if(!r)continue;
    if(r.conclusion==='success'){
      if(r===latest)state.deploy='';
      if(r===sync)state.sync='';
      continue;
    }
    const jobs=read(actions+'runs/'+r.id+'/jobs').jobs;
    const failed=jobs.flatMap(j=>(j.steps||[]).filter(s=>s.conclusion==='failure').map(s=>j.name+' / '+s.name));
    const importFailed=failed.some(s=>s.includes('Discover and import'));
    if(importFailed)state.sync='B 站合集 API 或文章导入失败。 '+r.html_url;
    else if(r===sync && jobs.some(j=>j.steps?.some(s=>s.name.includes('Discover and import')&&s.conclusion==='success')))state.sync='';
    if(r===latest&&!importFailed)state.deploy='部署未完成（'+(failed.join('、')||r.conclusion)+'） '+r.html_url;
  }
  return state;
}

function findings(data,now){
  const k=data.kb,n=data.today.neurons||0,elapsed=Math.max(1/24,(now%dayMs)/dayMs);
  const flags={
    cron:now-(data.cron||data.start)>dayMs?'Cloudflare 翻译定时任务超过 24 小时未运行。':'',
    quota:n>=8000?'本站 Workers AI 今日估计已用 '+Math.round(n)+' Neurons，按 10,000 计剩余约 '+Math.max(0,Math.round(10000-n))+'。按当前速度全天约 '+Math.round(n/elapsed)+'。未包含同账户其他应用和无计量的请求。':'',
    ai:data.failures>=3?'模型连续失败 '+data.failures+' 次，最近一次为'+(data.reason==='timeout'?'超时':'服务异常')+'。':'',
    knowledge:k.teams.length+k.events.length?'资料超过 30 天，请核实。队伍 '+(k.teams.join('、')||'无')+'。有赛程的赛事 '+(k.events.join('、')||'无')+'。':'',
    conflicts:k.conflicts?'同选手、同日、同赛事及场次有 '+k.conflicts+' 组不同队伍记录，需核对。':''
  };
  if(data.github?.sync)flags.repeatedSync=data.github.sync.failures>=2?'B 站连续两次同步失败。 '+workflow:'';
  flags.translationCheck=data.translationCheckFailed?'无法读取英文翻译队列。':'';
  if(data.translations){
    const late=data.translations.jobs.filter(j=>j.status!=='ready'&&j.since&&now-j.since>=dayMs);
    flags.stuck=late.length?'英文草稿等待超过 24 小时。'+late.map(j=>j.slug).join('、'):'';
  }
  flags.ruleCheck=now-(data.rulesAt||data.start)>dayMs?'赛事规则检查超过 24 小时未完成。':'';
  if(data.rules){
    const r=data.rules;
    flags.ruleSource=r.unavailable.length?'以下规则源无法读取，不能判断是否更新。'+r.unavailable.join('、'):'';
    if(r.changes.length || !r.unavailable.length)flags.rules=r.changes.length?'规则版本与本站不同，请复核后再更新。'+r.changes.join('、')+' https://balancedbydaylight.com/':'';
  }
  for(const slug in data.errors)flags['draft-'+slug]='英文草稿 '+slug+' 生成失败，等待重试。'+data.errors[slug];
  return flags;
}

function notices(history,flags,now){
  const items=[];
  for(const key in flags){
    const h=history[key]||{},message=flags[key];
    if(message && (!h.sent || now-h.sent>=dayMs)){
      items.push('异常 · '+message);h.sent=now;h.active=true;h.message=message;
    }else if(!message && h.active){
      items.push('已恢复 · '+key+'（此前：'+h.message+'）');h.active=false;
    }
    history[key]=h;
  }
  return items;
}

function weekly(data,flags){
  const w=data.week,k=data.kb,change=w.previous>0?((w.views/w.previous-1)*100).toFixed(1)+'%':'暂无可比基线';
  const lines=[flags.site?'网站探测异常':'网站最近一次探测正常',w.partial?'仅覆盖启用监控后的时间，首周数据不完整。':'按 UTC 周一至周日统计。',
    '浏览量 '+w.views+'（环比 '+change+'）','问答 '+w.asks+' 次，未找到有效答案或不可用 '+w.misses+' 次',
    '新增简报 '+w.reports+' 篇，生成英文草稿 '+w.translated+' 篇，新增社区内容 '+w.guides+' 条',
    '本站 AI 日均额度占比估计 '+(w.partial?'首周不计算':(w.neurons/700).toFixed(2)+'%')+'，缺用量的调用 '+w.unknown+' 次',
    '超过 30 天的队伍 '+k.teams.length+' 支，有赛程的赛事 '+k.events.length+' 项，疑似来源冲突 '+k.conflicts+' 组',
    data.translations?'当前待译 '+data.translations.waiting+' 篇，今天已处理 '+data.translations.calls+' 批。':'队列状态暂时未知。',
    '', '当前注意事项', ...Object.values(flags).filter(Boolean)];
  if(!Object.values(flags).some(Boolean))lines.push('本次检查未见异常。');
  return lines.join('\n');
}

function checkArchive(){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try{
    const store=PropertiesService.getScriptProperties(),p=store.getProperties(),now=Date.now();
    if(!p.token||!p.recipient||p.recipient!==Session.getEffectiveUser().getEmail())throw Error('Run install as owner');
    const flags={},history=JSON.parse(p.history||'{}');
    let data;
    try{
      data=getData(monitor,p.token);
      flags.monitor='';
      Object.assign(flags,findings(data,now));
      for(const key in history)if(key.startsWith('draft-')&&!(key in flags)) flags[key]='';
    }catch(e){
      if(!p.active) {console.log('Waiting for monitor activation: '+e.message);return;}
      flags.monitor='监控接口不可用，暂时无法判断翻译和 AI 状态。'+e.message;
    }
    try{
      const r=UrlFetchApp.fetch(site,{muteHttpExceptions:true});
      flags.site=r.getResponseCode()===200 && r.getContentText().includes('DBDCOMP')?'':'网站首页异常。'+site;
    }catch(e){flags.site='网站无法访问。'+site;}
    try{
      const snapshot=data && data.github;
      const read=url=>snapshot && snapshot[url.slice(actions.length)] || getData(url);
      Object.assign(flags,githubStatus(now,read));flags.github='';
    }
    catch(e){flags.github='无法读取 GitHub Actions 状态。'+e.message+' '+workflow;}
    const items=notices(history,flags,now);
    const send=(subject,body)=>MailApp.sendEmail({to:p.recipient,subject,body:body+'\n\n'+site+'\n'+workflow,name:'DBDCOMP'});
    if(items.length)send('DBDCOMP | '+(items.some(s=>s.startsWith('异常'))?'运行异常':'已恢复'),items.join('\n\n'));
    for(const key in history)if(!history[key].active && (!history[key].sent||now-history[key].sent>dayMs))delete history[key];
    store.setProperty('history',JSON.stringify(history));
    if(!data)return;
    if(!p.active){
      send('DBDCOMP | 监控已启用','这是首次连接确认。每天检查网站、同步、部署和 Worker 状态。每周一按 UTC 汇总上一周，首周仅包含启用后的数据。');
      store.setProperties({active:'yes',week:data.week.to});
      console.log('Monitoring active');return;
    }
    if(p.week!==data.week.to){
      send('DBDCOMP Weekly Report | '+data.week.from+' – '+data.week.to,weekly(data,flags));
      store.setProperty('week',data.week.to);
    }
  }finally{lock.releaseLock();}
}
