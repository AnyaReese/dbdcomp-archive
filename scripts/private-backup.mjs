// Local-only. Always decrypt to a new directory, never overwrite a live inbox.
import {DatabaseSync,backup} from 'node:sqlite';
import {createCipheriv,createDecipheriv,createPublicKey,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync,lstatSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
import pub from '../worker/extract-public.json' with {type:'json'};
process.umask(0o077);
const root=process.env.DBD_INBOX_DIR||join(homedir(),'Library/Application Support/DBDCOMP');
const keyPath=process.env.DBD_BACKUP_KEY||join(homedir(),'.config/dbdcomp-backup/aes.key');
const folder=process.env.DBD_BACKUP_DIR||join(homedir(),'Library/Application Support/DBDCOMP-Backups');
const [action='create',file,target]=process.argv.slice(2);
function check(dir){
  const db=new DatabaseSync(join(dir,'inbox.sqlite'),{readOnly:true});
  try{
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    for(const t of ['inbox','sources'])db.prepare('SELECT count(*) FROM '+t).get();
  }finally{db.close();}
  const k=createPublicKey(readFileSync(join(dir,'extract.pem'))).export({format:'jwk'});
  if(k.x!==pub.x||k.y!==pub.y)throw Error('Signing key does not match archive public key');
}
function pack(dir,prefix,files){
  for(const item of readdirSync(dir)){
    const path=join(dir,item),name=prefix+item,stat=lstatSync(path);
    if(stat.isSymbolicLink())throw Error('Remove symlink before backing up');
    if(stat.isDirectory())pack(path,name+'/',files);
    else if(stat.isFile()&&!/^inbox\.sqlite(?:-.*)?$/.test(name))files[name]=readFileSync(path).toString('base64');
  }
}
function restore(file,dir){
  const data=readFileSync(file);
  const cipher=createDecipheriv('aes-256-gcm',readFileSync(keyPath),data.subarray(0,12));
  cipher.setAuthTag(data.subarray(12,28));
  const payload=JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]));
  assert.equal(payload.version,1);
  mkdirSync(dir);
  for(const [name,value] of Object.entries(payload.files)){
    const path=resolve(dir,name);
    if(!path.startsWith(resolve(dir)+'/'))throw Error('Bad archive entry');
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,Buffer.from(value,'base64'),{flag:'wx'});
  }
  check(dir);
  console.log('Verified SQLite integrity, signing key and',Object.keys(payload.files).length,'files');
}
const temp=mkdtempSync(join(tmpdir(),'dbd-backup-'));
try{
  if(action==='create'){
    check(root);
    mkdirSync(folder,{recursive:true});mkdirSync(dirname(keyPath),{recursive:true});
    if(!existsSync(keyPath))writeFileSync(keyPath,randomBytes(32),{flag:'wx'});
    const db=new DatabaseSync(join(root,'inbox.sqlite'),{readOnly:true});
    try{await backup(db,join(temp,'inbox.sqlite'));}finally{db.close();}
    const files={'inbox.sqlite':readFileSync(join(temp,'inbox.sqlite')).toString('base64')};
    pack(root,'',files);pack('scripts/inbox','tools/inbox/',files);pack('src/data/knowledge','knowledge/',files);
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',readFileSync(keyPath),iv);
    const body=Buffer.concat([cipher.update(JSON.stringify({version:1,files})),cipher.final()]);
    const output=join(folder,new Date().toISOString().replaceAll(':','-')+'.aes');
    writeFileSync(output,Buffer.concat([iv,cipher.getAuthTag(),body]),{flag:'wx'});
    restore(output,join(temp,'verify'));console.log(output);
  }else if(action==='verify'&&file)restore(file,join(temp,'verify'));
  else if(action==='restore'&&file&&target)restore(file,target);
  else throw Error('Use create, verify FILE or restore FILE NEW_DIRECTORY');
}finally{rmSync(temp,{recursive:true,force:true});}
