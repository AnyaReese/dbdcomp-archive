// Signed maintenance calls can seed an empty issue once or exercise a separate
// synthetic issue. They cannot edit, read or publish an existing real draft.
import {signedBody} from '../../worker/auth.mjs';
import {sourceVersion} from '../../worker/source-version.mjs';

export async function operation(req,env,path){
  const raw=await signedBody(req,path);
  if(typeof raw!=='string')return raw;
  const data=JSON.parse(raw);
  const owner=env.OWNER_EMAIL.toLowerCase();
  const call=(store,email,input)=>store.fetch('https://internal/edit',{
    method:'POST',headers:{'X-Actor':email,'X-Trial':path==='/ops/trial'?'yes':'no'},body:JSON.stringify(input)
  });
  if(path==='/ops/initialize'){
    const {source,draft,editor}=data;
    return call(env.REVIEWS.getByName('vol-20'),owner,{action:'initialize',source,draft,editor});
  }
  if(!/^[a-f0-9-]{36}$/.test(data.run))return new Response(null,{status:400});
  const store=env.REVIEWS.getByName('trial:'+data.run);
  const editor='test-editor@example.invalid';
  if(data.action==='initialize'){
    const source={slug:'vol-20',title:'Test',blocks:[{type:'paragraph',nodes:[{text:'Test'}]}]};
    const draft={slug:source.slug,title:'Test',draft:[['Test']],status:'ready',version:await sourceVersion(source)};
    return call(store,owner,{action:'initialize',source,draft,editor});
  }
  if(data.action==='current')return Response.json(await store.current());
  return call(store,data.role==='owner'?owner:editor,data);
}
