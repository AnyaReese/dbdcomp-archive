import publicKey from './extract-public.json' with { type: 'json' };

const encode = new TextEncoder();
const verifyKey = key => crypto.subtle.importKey('jwk', key,
  {name:'ECDSA', namedCurve:'P-256'}, false, ['verify']);

export async function signedBody(request, path, key=publicKey) {
  const fail = status => Response.json({error:'Invalid request'}, {status});
  if (request.method !== 'POST') return fail(405);
  if (request.headers.has('Origin')) return fail(403);
  const time = request.headers.get('X-Archive-Time');
  const signature = request.headers.get('X-Archive-Signature');
  if (!/^\d{13}$/.test(time ?? '') || Math.abs(Date.now() - Number(time)) > 60000 ||
      !/^[A-Za-z0-9+/]{86}==$/.test(signature ?? '')) return fail(401);
  if (request.headers.get('Content-Type') !== 'application/json') return fail(415);
  const reader = request.body?.getReader();
  if (!reader) return fail(400);
  const decoder = new TextDecoder();
  let size = 0, body = '';
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) { await reader.cancel(); return fail(413); }
    body += decoder.decode(value,{stream:true});
  }
  body += decoder.decode();
  const valid = await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'}, await verifyKey(key),
    Uint8Array.from(atob(signature), c => c.charCodeAt(0)),
    encode.encode('POST ' + path + '\n' + time + '\n' + body));
  if (!valid) return fail(401);
  return body;
}
