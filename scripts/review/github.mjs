import {SignJWT,importPKCS8} from 'jose';
const repo='/repos/AnyaReese/dbdcomp-archive';
export async function trigger(secret,id,send=null,verifyOnly=false){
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
      const url='https://api.github.com'+path;
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),8000);
      const init={
        method:body?'POST':'GET',redirect:'manual',signal:controller.signal,
        headers:{Authorization:'Bearer '+token,'User-Agent':'DBDCOMP-release','Content-Type':'application/json',Accept:'application/vnd.github+json'},
        ...(body?{body:JSON.stringify(body)}:{})
      };
      try{
        const response=await (send?send(url,init):fetch(url,init));
        if(!response.ok)throw Error('GitHub HTTP '+response.status);
        if(path.endsWith('/dispatches'))return;
        stage+='响应';
        return await response.json();
      }finally{clearTimeout(timer)}
    }
    const installation=await call(repo+'/installation',jwt);
    stage='权限范围';
    if(installation.account?.login!=='AnyaReese'||installation.repository_selection!=='selected'||
       installation.permissions?.actions!=='write'||!Number.isSafeInteger(installation.id))throw Error('Installation mismatch');
    const {token}=await call('/app/installations/'+installation.id+'/access_tokens',jwt,{
      repository_ids:[1432550824],permissions:{actions:'write'}
    });
    if(!token)throw Error('Missing token');
    await call(repo+'/actions/workflows/deploy.yml/dispatches',token,{ref:'main',inputs:{sync:'false',release:id,...(verifyOnly?{verify_only:'true'}:{})}});
  }catch(error){
    const detail=/^GitHub HTTP \d{3}$/.test(error.message)?error.message:
       /illegal invocation/i.test(error.message)?'调用方式错误':
      /redirect/i.test(error.message)?'重定向':
      /network|connection/i.test(error.message)?'网络连接错误':
      /header/i.test(error.message)?'请求头错误':
      /abort|timeout/i.test(error.name+error.message)?'超时':error instanceof SyntaxError?'数据格式错误':
      error instanceof TypeError?'请求或参数错误':'未通过';
    throw new DispatchError(stage+' · '+detail);
  }
}
export class DispatchError extends Error {}
