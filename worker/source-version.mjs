// Keep this projection compatible with existing private drafts.
export async function sourceVersion({slug,title,blocks}) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({slug,title,blocks})));
  return slug+':'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
