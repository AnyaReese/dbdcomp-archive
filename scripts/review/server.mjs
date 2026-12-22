import {review,fail} from './engine.mjs';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,existsSync,rmSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {sourceVersion} from '../../worker/source-version.mjs';

process.umask(0o077);
const root=process.env.DBD_REVIEW_DIR||join(homedir(),'Library/Application Support/DBDCOMP/review');
const read=name=>JSON.parse(readFileSync(join(root,name),'utf8'));
const {owner,slug,editor}=read('settings.json');
if(!/^vol-\d+$/.test(slug)||!owner||owner===editor)throw Error('Invalid settings');
const source=read(slug+'.json');
const version=await sourceVersion(source);
const draft=read('../translations/'+slug+'-'+version.split(':')[1]+'.json');
const file=join(root,slug+'-state.json');
let state=review({source,draft,version,owner,editor},existsSync(file)?read(slug+'-state.json'):null).state;
function persist(next){
  writeFileSync(file+'.tmp',JSON.stringify(next));
  renameSync(file+'.tmp',file);
  state=next;
}
if(!existsSync(file))persist(state);
const port=Number(process.env.DBD_REVIEW_PORT||4392),host='127.0.0.1:'+port;
const token=()=>randomBytes(32).toString('hex');
const sessions=new Map();
function issue(email,assignment){
  const id=token();
  sessions.set(id,{email,assignment,expires:Date.now()+8*3600000});
  return id;
}
const admin=issue(owner,slug);
const origin='http://'+host;

const assets=new Map([['/replays.js',['../../src/scripts/replays.js','text/javascript']],['/replays.css',['../../src/scripts/replays.css','text/css']],['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]);
createServer(async(req,res)=>{
  const send=(code,data,type='application/json')=>{
    res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; frame-src https://player.bilibili.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    res.end(type==='application/json'?JSON.stringify(data):data);
  };
  try{
    if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!==origin))fail(403,'仅限本机。');
    if(req.method==='GET'&&assets.has(req.url)){
      const [file,type]=assets.get(req.url);
      return send(200,readFileSync(new URL(file,import.meta.url)),type);
    }
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')fail(403,'拒绝访问。');
    let raw='';
    req.setEncoding('utf8');
    for await(const chunk of req){raw+=chunk;if(raw.length>100000)fail(413,'内容过长。')}
    const input=JSON.parse(raw);
    const session=sessions.get(req.headers.authorization?.replace(/^Bearer /,''));
    if(!session||session.expires<=Date.now()||session.assignment!==slug)fail(401,'请使用本机私有入口重新打开。');
    const admin=session.email===owner;
    if(!admin&&![state.editor,state.reviewer].includes(session.email))fail(403,'分配已撤销。');
    if(req.url!=='/review/'+slug)fail(404,'找不到稿件。');
    if(input.action==='preview'&&admin&&state.editor)return send(200,{id:issue(state.editor,slug)});
    if(['publish','rollback'].includes(input.action)&&JSON.stringify(read(slug+'.json'))!==JSON.stringify(source))fail(409,'原文已更新。');
    const engine=review({source,draft,version,owner,editor},state);
    const view=engine.request(input,session.email);
    if(input.action!=='read'){
      const previous=state;
      persist(engine.state);
      if(previous.editor!==state.editor||previous.reviewer!==state.reviewer)
        for(const [id,s] of sessions)if(s.email!==owner)sessions.delete(id);
      if(['publish','rollback','withdraw'].includes(input.action)){
        const preview=join(root,slug+'-preview.json');
        if(!state.live)rmSync(preview,{force:true});
        else {
          writeFileSync(preview+'.tmp',JSON.stringify(engine.published(),null,2));
          renameSync(preview+'.tmp',preview);
        }
      }
    }else view.photo=readFileSync(join(root,slug+'.jpg'),'base64');
    send(200,view);
  }catch(e){send(Number.isInteger(e.code)?e.code:500,{error:Number.isInteger(e.code)?e.message:'无法读取或保存，请检查本机审稿目录。'});}
}).listen(port,'127.0.0.1',()=>{
  writeFileSync(join(root,'open.html'),`<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>DBDCOMP 审稿</title><a href="${origin}/#${slug}/${admin}">打开本机审稿台</a><script>location.replace(document.querySelector('a').href)</script>`);
  console.log('Local review ready',port);
});
