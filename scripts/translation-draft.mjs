import {sourceVersion} from '../worker/source-version.mjs';
import issues from '../src/data/issues.json' with {type:'json'};
import {sign} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';

const [action,slug]=process.argv.slice(2);
if(action!=='status'&&(!['run','read'].includes(action)||!/^[-a-z0-9]{1,80}$/.test(slug??''))) throw Error('Use status, run SLUG or read SLUG');
const root=process.env.DBD_INBOX_DIR||join(homedir(),'Library/Application Support/DBDCOMP');
const key=await readFile(join(root,'extract.pem'));
const body=JSON.stringify({action,slug});
const time=String(Date.now());
const signature=sign('sha256',Buffer.from('POST /api/translations\n'+time+'\n'+body),{key,dsaEncoding:'ieee-p1363'}).toString('base64');
const response=await fetch('https://dbdcomp-archive-api.anyalin.workers.dev/api/translations',{
  method:'POST',body,redirect:'error',signal:AbortSignal.timeout(180000),
  headers:{'Content-Type':'application/json','X-Archive-Time':time,'X-Archive-Signature':signature}
});
const data=await response.json();
if(!response.ok) throw Error(response.status+' '+JSON.stringify(data));
if(action==='read' && data.status==='ready') {
  const source=issues.find(i=>i.slug===slug);
  if(!source||data.slug!==slug||data.version!==await sourceVersion(source))throw Error('Source changed. Refusing stale draft.');
  const dir=join(root,'translations');
  await mkdir(dir,{recursive:true,mode:0o700});
  const file=join(dir,slug+'-'+data.version.split(':')[1]+'.json');
  await writeFile(file,JSON.stringify(data,null,2)+'\n',{mode:0o600});
  console.log(file);
} else console.log(data);
