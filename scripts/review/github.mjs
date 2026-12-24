import {SignJWT,importPKCS8} from 'jose';
const repo='/repos/AnyaReese/dbdcomp-archive';
export async function trigger(secret,id,send=fetch,verifyOnly=false){
  if(!/^(?:live-\d+|[a-f0-9-]{36})$/.test(id))throw Error('Invalid release identifier');
  let stage='读取配置';
  try{
    const app=typeof secret==='string'?JSON.parse(secret):secret;
    stage='应用签名';
    const now=Math.floor(Date.now()/1000);
    const jwt=await new SignJWT({}).setProtectedHeader({alg:'RS256'}).setIssuer(String(app.id))
      .setIssuedAt(now-60).setExpirationTime(now+480).sign(await importPKCS8(app.key,'RS256'));
    async function call(path,token,body){
      stage=path.endsWith('/installation')?'安装检查':path.endsWith('/access_tokens')?'申请临时授权':'启动构建';
      const response=await send('https://api.github.com'+path,{
        method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(6500),
        headers:{Authorization:'Bearer '+token,'User-Agent':'DBDCOMP-release','Content-Type':'application/json',Accept:'application/vnd.github+json'},
        body:body?JSON.stringify(body):undefined
      });
      if(!response.ok)throw Error('GitHub HTTP '+response.status);
      return response;
    }
    const installation=await (await call(repo+'/installation',jwt)).json();
    stage='权限范围';
    if(installation.account?.login!=='AnyaReese'||installation.repository_selection!=='selected'||
       installation.permissions?.actions!=='write'||!Number.isSafeInteger(installation.id))throw Error('Installation mismatch');
    const {token}=await (await call('/app/installations/'+installation.id+'/access_tokens',jwt,{
      repository_ids:[1432550824],permissions:{actions:'write'}
    })).json();
    if(!token)throw Error('Missing token');
    await call(repo+'/actions/workflows/deploy.yml/dispatches',token,{ref:'main',inputs:{sync:'false',release:id,...(verifyOnly?{verify_only:'true'}:{})}});
  }catch(error){
    const detail=/^GitHub HTTP \d{3}$/.test(error.message)?error.message:
      error.name==='TimeoutError'?'超时':error instanceof SyntaxError?'数据格式错误':
      error instanceof TypeError?'请求或参数错误':'未通过';
    throw new DispatchError(stage+' · '+detail);
  }
}
export class DispatchError extends Error {}
