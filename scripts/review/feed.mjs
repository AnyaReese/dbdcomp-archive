export default {
  async fetch(request,env){
    if(request.method!=='GET'||new URL(request.url).pathname!=='/vol-20')return new Response(null,{status:404});
    const data=await env.PUBLISHED.current();
    return Response.json(new URL(request.url).searchParams.has("sync")?{id:data.release}:data,{headers:{'Cache-Control':'no-store'}});
  }
};
