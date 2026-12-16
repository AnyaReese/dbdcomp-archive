import {track} from './monitor.mjs';

const day=86400000;
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export class ArchiveViews {
  constructor(state) {
    this.storage=state.storage;
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS views (id INTEGER PRIMARY KEY, total INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS seen (token TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS seen_expiry ON seen(expires)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS daily (id INTEGER PRIMARY KEY, day INTEGER, visitors INTEGER)');
  }
  async fetch(request) {
    const data=request.method==='POST'?await request.json():null;
    const now=Date.now(),today=Math.floor(now/day);
    let counted=false,unique=false;
    if(data){
      this.sql.exec('DELETE FROM seen WHERE expires<=?',now);
      const claim=(key,until)=>this.sql.exec('INSERT OR IGNORE INTO seen VALUES (?,?)',key,until).rowsWritten>0;
      counted=claim('p:'+data.page,now+1800000);
      unique=claim('v:'+data.visitor,(today+1)*day);
      if(counted)this.sql.exec('INSERT INTO views VALUES (1,1) ON CONFLICT(id) DO UPDATE SET total=total+1');
      if(unique)this.sql.exec('INSERT INTO daily VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET visitors=CASE WHEN daily.day=excluded.day THEN visitors+1 ELSE 1 END,day=excluded.day',today);
    }
    const total=this.sql.exec('SELECT total FROM views WHERE id=1').toArray()[0]?.total??0;
    const visitors=this.sql.exec('SELECT visitors FROM daily WHERE day=?',today).toArray()[0]?.visitors??0;
    if(data&&await this.storage.getAlarm()===null)await this.storage.setAlarm((today+1)*day);
    return Response.json({total,today:visitors,counted,unique});
  }
  async alarm(){
    this.sql.exec('DELETE FROM seen WHERE expires<=?',Date.now());
    const next=this.sql.exec('SELECT MIN(expires) AS next FROM seen').toArray()[0].next;
    if(next)await this.storage.setAlarm(next);
  }
}

export async function recordView(request, env) {
  const origin=request.headers.get('Origin');
  if(origin!=='https://anyareese.me')return new Response(null,{status:403});
  const headers={'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store',Vary:'Origin'};
  if(!['POST','GET'].includes(request.method))return new Response(null,{status:405,headers});
  const key=request.headers.get('CF-Connecting-IP')||'unknown';
  if(!(await env.VIEW_LIMITER.limit({key})).success)return new Response(null,{status:429,headers});
  const agent=request.headers.get('User-Agent')||'';
  const bot=!agent||/bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|preview|monitoring|curl\/|wget\//i.test(agent)||request.cf?.botManagement?.verifiedBot;
  let body;
  if(request.method==='POST'&&!bot&&request.body){
    if(Number(request.headers.get('Content-Length'))>256)return new Response(null,{status:413,headers});
    const data=await request.json().catch(()=>null);
    if(!uuid.test(data?.visitor)||!uuid.test(data?.page))return new Response(null,{status:400,headers});
    body=JSON.stringify({visitor:data.visitor,page:data.page});
  }
  const counter=env.VIEWS.get(env.VIEWS.idFromName('archive'));
  const result=body?await counter.fetch('https://counter.internal/visit',{method:'POST',body}):await counter.fetch('https://counter.internal/total');
  const {total,today,counted,unique}=await result.json();
  if(counted||unique)await track(env,{type:'view',counted,unique});
  return Response.json({total,today},{headers});
}
