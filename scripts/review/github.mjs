import {SignJWT,importPKCS8} from 'jose';
const repo='/repos/AnyaReese/dbdcomp-archive';
export async function trigger(secret,id,send=fetch,verifyOnly=false){
  if(!/^(?:live-\d+|[a-f0-9-]{36})$/.test(id))throw Error('Invalid release identifier');
  const app=JSON.parse(secret);
  const now=Math.floor(Date.now()/1000);
  const jwt=await new SignJWT({}).setProtectedHeader({alg:'RS256'}).setIssuer(String(app.id))
    .setIssuedAt(now-60).setExpirationTime(now+480).sign(await importPKCS8(app.key,'RS256'));
  async function call(path,token,body){
    const response=await send('https://api.github.com'+path,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(6500),
      headers:{Authorization:'Bearer '+token,'User-Agent':'DBDCOMP-release','Content-Type':'application/json',Accept:'application/vnd.github+json'},
      body:body?JSON.stringify(body):undefined
    });
    if(!response.ok)throw Error('GitHub HTTP '+response.status);
    return response;
  }
  const installation=await (await call(repo+'/installation',jwt)).json();
  if(installation.account?.login!=='AnyaReese'||installation.repository_selection!=='selected'||
     installation.permissions?.actions!=='write'||!Number.isSafeInteger(installation.id))throw Error('Installation mismatch');
  const {token}=await (await call('/app/installations/'+installation.id+'/access_tokens',jwt,{
    repository_ids:[1432550824],permissions:{actions:'write'}
  })).json();
  if(!token)throw Error('Missing token');
  const result=await call(repo+'/actions/workflows/deploy.yml/dispatches',token,{ref:'main',inputs:{sync:'false',release:id,...(verifyOnly?{verify_only:'true'}:{})}});
  await result.body?.cancel();
}
