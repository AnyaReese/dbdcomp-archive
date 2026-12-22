export default {
  async fetch(request,env){
    if(request.method!=='GET'||new URL(request.url).pathname!=='/vol-20')return new Response(null,{status:404});
    return Response.json(await env.PUBLISHED.current(),{headers:{'Cache-Control':'no-store'}});
  }
};
