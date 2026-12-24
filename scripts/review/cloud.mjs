import {trigger,DispatchError} from './github.mjs';
import {selection,status} from './release.mjs';
import {signedBody} from '../../worker/auth.mjs';
import backupKey from './backup-public.json' with {type:'json'};
import {operation} from './operations.mjs';
import {DurableObject} from 'cloudflare:workers';
import {googleEmail} from './google.mjs';
import {review,fail} from './engine.mjs';
import {sourceVersion} from '../../worker/source-version.mjs';

const slug='vol-20';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; img-src 'self' data: https://anyareese.me; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' https://accounts.google.com/gsi/style; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://player.bilibili.com https://accounts.google.com/gsi/; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const json=(data,status=200)=>Response.json(data,{status,headers});
export default {
  async fetch(req,env){
    const {pathname,origin}=new URL(req.url);
    if(pathname==='/ops/backup'){
      const raw=await signedBody(req,pathname,backupKey);
      if(typeof raw!=='string')return raw;
      return json(await env.REVIEWS.getByName(slug).backup(JSON.parse(raw).rev));
    }
    if(['/ops/initialize','/ops/trial'].includes(pathname))return operation(req,env,pathname);
    if(req.method==='GET'&&pathname==='/login-config')return json({clientId:env.GOOGLE_CLIENT_ID||''});
    if(req.method==='GET'&&['/','/app.js','/style.css','/replays.js','/replays.css'].includes(pathname)){
      const asset=await env.UI.fetch(req);
      return new Response(asset.body,{status:asset.status,headers:{...headers,'Content-Type':asset.headers.get('Content-Type')}});
    }
    if(req.method!=='POST'||pathname!=='/review/'+slug||req.headers.get('Origin')!==origin||req.headers.get('Content-Type')!=='application/json')return json({error:'拒绝访问。'},403);
    const token=req.headers.get('Authorization')?.match(/^Bearer ([^ ]+)$/)?.[1];
    const email=await googleEmail(token,env.GOOGLE_CLIENT_ID).catch(()=>'');
    if(!email||!env.OWNER_EMAIL)return json({error:'请使用获邀的 Gmail 账号登录。'},401);
    let body=await req.text();
    if(origin==='http://localhost:8796'&&env.LOCAL_SEED&&email===env.OWNER_EMAIL.toLowerCase()){
      const input=JSON.parse(body);
      if(input.action==='initializeLocal'){
        const {source,draft,editor}=JSON.parse(env.LOCAL_SEED);
        body=JSON.stringify({action:'initialize',source,draft,editor});
      }else if(input.action==='read')body=JSON.stringify({action:'read',localSeed:true});
    }
    if(body.length>500000)return json({error:'请求过大。'},413);
    return env.REVIEWS.getByName(slug).fetch('https://internal/edit',{method:'POST',headers:{'X-Actor':email},body});
  }
};
export class ReviewStore extends DurableObject{
  constructor(ctx,env){
    super(ctx,env);
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS records (name TEXT, part INTEGER, value TEXT, PRIMARY KEY(name, part))');
  }
  load(name){
    const text=this.sql.exec('SELECT value FROM records WHERE name=? ORDER BY part',name).toArray().map(r=>r.value).join('');
    return text?JSON.parse(text):null;
  }
  save(name,data){
    this.sql.exec('DELETE FROM records WHERE name=?',name);
    const text=JSON.stringify(data);
    for(let i=0;i<text.length;){
      let end=Math.min(i+100000,text.length);
      if(/[\uD800-\uDBFF]/.test(text[end-1]))end--;
      this.sql.exec('INSERT INTO records VALUES(?,?,?)',name,i,text.slice(i,end));
      i=end;
    }
  }
  backup(rev){
    const state=this.load('state');
    if(!state||rev===state.rev)return {unchanged:true};
    return {schema:1,seed:this.load('seed'),state};
  }
  current(includeRelease=false){
    const seed=this.load('seed');
    if(!seed)throw Error('Not initialized');
    const state=this.load('state');
    const result={slug,edition:review({...seed,owner:this.env.OWNER_EMAIL},state).published()};
    if(includeRelease)result.release=selection(state)?.id??null;
    return result;
  }
  async fetch(req){
    try{
      const owner=this.env.OWNER_EMAIL.toLowerCase(),email=req.headers.get('X-Actor');
      const input=await req.json();
      const trial=req.headers.get('X-Trial')==='yes';
      if(input.action==='initialize'){
        if(email!==owner)fail(403,'仅主编可以导入。');
        const {source,draft,editor}=input;
        const version=await sourceVersion(source);
        if(source.slug!==slug||(!trial&&version!==this.env.SOURCE_VERSION)||editor===owner)fail(409,'请核对期号、原文版本和编辑。');
        const seed={source,draft,version,editor};
        const engine=review({...seed,owner});
        this.ctx.storage.transactionSync(()=>{
          if(this.load('seed'))fail(409,'本期已经初始化。');
          this.save('seed',seed);
          this.save('state',engine.state);
        });
        return json({ok:true});
      }
      const seed=this.load('seed');
      if(!seed&&email===owner&&input.action==='read')return json({initialize:true,localSeed:input.localSeed===true});
      if(!seed)fail(403,'尚未分配。');
      const engine=review({...seed,owner},this.load('state'));
      if(!trial&&['publish','rollback'].includes(input.action)&&seed.version!==this.env.SOURCE_VERSION)fail(409,'原文已变更。');
      if(input.action==='deliveryStatus'){
        engine.request({action:'read'},email);
        const job=selection(engine.state),live=engine.state.live;
        const result=await status(job,live);
        const failure=this.load('dispatchFailure');
        if(failure&&failure.id===job?.id&&result.phase==='发布中'&&!result.reason.includes('构建'))
          return json({job,live,result:{phase:'发布失败',reason:failure.reason}});
        return json({job,live,result});
      }
      const previous=engine.state.delivery?.id;
      const view=engine.request(input,email);
      view.delivery=selection(engine.state);
      if(input.action!=='read')this.ctx.storage.transactionSync(()=>this.save('state',engine.state));
      const verifyOnly=trial&&input.action==='publish'&&input.verifyDispatch===true;
      if((!trial||verifyOnly)&&engine.state.delivery&&previous!==engine.state.delivery.id){
        const {id}=engine.state.delivery;
        this.ctx.waitUntil(trigger(this.env.RELEASE_APP,id,fetch,trial).catch(error=>{
          if(this.load('state').delivery?.id!==id)return;
          const detail=error instanceof DispatchError?error.message:'请检查发布授权或网络';
          this.ctx.storage.transactionSync(()=>this.save('dispatchFailure',{id,reason:'未能触发部署，'+detail+'。稿件已保存，可重试同步。'}));
        }));
      }
      return json(view);
    }catch(e){return Number.isInteger(e.code)&&e.code>=400&&e.code<500?json({error:e.message},e.code):json({error:'读取或保存失败。'},500)}
  }
}

// Service binding only. No HTTP route from the editor domain to this entrypoint.
import {WorkerEntrypoint} from 'cloudflare:workers';
export class PublishedOnly extends WorkerEntrypoint {
  async current(){
    return this.env.REVIEWS.getByName(slug).current(true);
  }
}
