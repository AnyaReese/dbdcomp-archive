import {sign} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync,readdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {dispatch} from './dispatch.mjs';
import {review} from './engine.mjs';
const root=homedir()+'/Library/Application Support/DBDCOMP/release/';
async function backup(){
  const dir=root+'snapshots/';
  mkdirSync(dir,{recursive:true,mode:0o700});
  const last=Math.max(-1,...readdirSync(dir).filter(f=>/^\d+\.json$/.test(f)).map(f=>Number(f.split('.')[0])));
  const body=JSON.stringify({rev:last}),time=String(Date.now());
  const signature=sign('sha256',Buffer.from('POST /ops/backup\n'+time+'\n'+body),
    {key:readFileSync(root+'backup.pem'),dsaEncoding:'ieee-p1363'}).toString('base64');
  const res=await fetch('https://dbdcomp-review.anyalin.workers.dev/ops/backup',{method:'POST',redirect:'error',body,signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json','X-Archive-Time':time,'X-Archive-Signature':signature}});
  if(!res.ok)throw Error('Backup HTTP '+res.status);
  const data=await res.json();
  if(data.unchanged)return;
  const {seed,state}=data;
  if(data.schema!==1||seed.source.slug!=='vol-20'||!Number.isSafeInteger(state.rev)||state.rev<=last)throw Error('Unexpected backup version');
  const file=dir+state.rev+'.json';
  writeFileSync(file+'.tmp',JSON.stringify(data),{mode:0o600});
  const copy=JSON.parse(readFileSync(file+'.tmp'));
  review({...copy.seed,owner:'restore@example.invalid'},copy.state).request({action:'read'},'restore@example.invalid');
  renameSync(file+'.tmp',file);
  console.log('Verified backup revision',state.rev);
}
const jobs=[backup()];
if(!process.argv.includes('--backup-only'))jobs.push(dispatch());
for(const r of await Promise.allSettled(jobs))if(r.status==='rejected'){console.error(r.reason.message);process.exitCode=1}
