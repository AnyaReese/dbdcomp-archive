// Short names and score codes alone do not establish a language.
export function wrongLanguage(text,english){
  if(english===undefined||/^SEARCH: [^\n]{1,90}$/.test(text.trim()))return false;
  if(english)return /\p{Script=Han}{3}/u.test(text);
  return !/\p{Script=Han}/u.test(text) && (text.match(/[a-z]+/gi)?.length??0)>=5;
}

// Parse complete SSE data lines across arbitrary UTF-8 transport boundaries.
export async function collect(stream,provider,emit,signal,english) {
  const reader=stream.getReader(),decoder=new TextDecoder();
  const cancel=()=>reader.cancel().catch(()=>{});
  signal.addEventListener('abort',cancel,{once:true});
  let buffer='',answer='',usage,complete=false;
  function line(raw){
    if(!raw.startsWith('data:'))return;
    const data=raw.slice(5).trim();
    if(data==='[DONE]'){complete=true;return;}
    if(!data)return;
    const chunk=JSON.parse(data);
    if(chunk.error)throw Error('Provider error');
    usage=chunk.usage??usage;
    const gem=chunk.candidates?.[0],cf=chunk.choices?.[0];
    const reason=gem?.finishReason??cf?.finish_reason;
    if(reason && reason.toLowerCase()!=='stop')throw Error('Incomplete response');
    if(reason)complete=true;
    const text=provider==='gemini'?gem?.content?.parts?.filter(p=>!p.thought).map(p=>p.text??'').join(''):
      cf?.delta?.content??chunk.response;
    if(typeof text!=='string'||!text)return;
    answer+=text;
    if(english&&/\p{Script=Han}{3}/u.test(answer))throw Error('Wrong language');
    emit(text);
  }
  try{
    while(true){
      signal.throwIfAborted();
      const {value,done}=await reader.read();
      signal.throwIfAborted();
      buffer+=decoder.decode(value,{stream:!done});
      const lines=buffer.split('\n');buffer=lines.pop();
      for(const raw of lines)line(raw);
      if(done){line(buffer);break;}
    }
    if(!answer.trim()||!complete)throw Error('Incomplete response');
    if(wrongLanguage(answer,english))throw Error('Wrong language');
    return {response:answer,usage};
  }finally{
    signal.removeEventListener('abort',cancel);
    cancel();reader.releaseLock();
  }
}

// Existing JSON clients and instant archive hits keep their original response format.
export function streamResponse(headers,generate){
  const encoder=new TextEncoder();
  let closed=false;
  const body=new ReadableStream({
    async start(controller){
      const send=event=>{if(!closed)controller.enqueue(encoder.encode(JSON.stringify(event)+'\n'));};
      try{
        const response=await generate(send);
        send({final:await response.json()});
      }catch{send({error:true});}
      finally{if(!closed)controller.close();}
    },
    cancel(){closed=true;}
  });
  return new Response(body,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8'}});
}
