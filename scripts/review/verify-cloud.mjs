import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {sign,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {sourceVersion} from '../../worker/source-version.mjs';
import issues from '../../src/data/issues.json' with {type:'json'};

const root=homedir()+'/Library/Application Support/DBDCOMP/';
const key=readFileSync(root+'extract.pem');
const host='https://dbdcomp-review.anyalin.workers.dev';
const run=randomUUID();
async function post(path,data,code=200){
  const time=String(Date.now()),body=JSON.stringify(data);
  const signature=sign('sha256',Buffer.from('POST '+path+'\n'+time+'\n'+body),{key,dsaEncoding:'ieee-p1363'}).toString('base64');
  const res=await fetch(host+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{'X-Archive-Time':time,'X-Archive-Signature':signature,'Content-Type':'application/json'},body});
  if(res.status!==code)console.error(res.headers.get("cf-ray"),res.headers.get("content-type"));
  assert.equal(res.status,code,path+' '+(data.action||'seed')+' HTTP '+res.status);
  return res.json();
}
if(process.argv.includes('--initialize')){
  const seed=JSON.parse(readFileSync(root+'review/vol-20-seed.json'));
  const settings=JSON.parse(readFileSync(root+'review/settings.json'));
  assert.equal(seed.editor,settings.editor);
  assert.equal(await sourceVersion(issues.find(i=>i.slug==='vol-20')),seed.draft.version);
  assert.equal((await post('/ops/initialize',seed)).ok,true);
  console.log('Vol.20 initialized');
}else{
  let rev=0;
  const act=async(action,fields={},code=200)=>{
    const r=await post('/ops/trial',{run,action,rev,...fields},code);
    if(r.rev!==undefined)rev=r.rev;
    return r;
  };
  await act('initialize');
  const marker='Edited '+run;
  await act('save',{index:1,texts:[marker],note:'PRIVATE_NOTE'});
  await act('save',{index:1,texts:['stale'],note:'',rev:0},409);
  const read=await act('read');
  assert.equal(read.admin,false);
  assert.equal(read.rows[1].texts[0],marker);
  assert.equal((await act('current')).edition,null);
  await act('publish',{},403);
  await act('confirm',{index:0});await act('confirm',{index:1});
  await act('submit');
  const verifyDispatch=process.argv.includes('--verify-dispatch');
  const published=await act('publish',{verifyDispatch});
  if(verifyDispatch)console.log('Check build only: review-'+published.delivery.id);
  if(verifyDispatch){
    await new Promise(resolve=>setTimeout(resolve,4500));
    const check=await post('/ops/trial',{run,action:'deliveryStatus'});
    assert.equal(check.result.phase,'发布中',check.result.reason);
  }
  const target=rev;
  const live=await act('current');
  assert.equal(live.edition.draft[0][0],marker);
  assert(!JSON.stringify(live).includes('PRIVATE_NOTE'));
  await act('withdraw',{},403);await act('rollback',{target},403);
  await act('withdraw',{role:'owner'});
  assert.equal((await act('current')).edition,null);
  await act('rollback',{target,role:'owner'});
  assert.deepEqual(await act('current'),live);
  await act('withdraw',{role:'owner'});
  await act('assign',{role:'owner',email:''});
  await act('read',{},403);
  console.log('Cloud trial passed: persistence, conflicts, submit, publish, private notes, withdraw, restore, revoke');
}
