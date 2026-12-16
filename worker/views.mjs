import {track} from './monitor.mjs';
// A single persistent row for the entire archive. No per-visitor records.
export class ArchiveViews {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS views (id INTEGER PRIMARY KEY, total INTEGER NOT NULL)');
  }
  async fetch(request) {
    if(new URL(request.url).pathname==='/total') {
      const [row]=this.sql.exec('SELECT total FROM views WHERE id=1').toArray();
      return Response.json(row??{total:0});
    }
    const [row] = this.sql.exec('INSERT INTO views VALUES (1,1) ON CONFLICT(id) DO UPDATE SET total=total+1 RETURNING total').toArray();
    return Response.json(row);
  }
}

export async function recordView(request, env) {
  const origin = request.headers.get('Origin');
  if (origin !== 'https://anyareese.me') return new Response(null, {status:403});
  const headers = {'Access-Control-Allow-Origin':origin, 'Cache-Control':'no-store', Vary:'Origin'};
  if (request.method !== 'POST') return new Response(null, {status:405, headers});
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!(await env.VIEW_LIMITER.limit({key})).success) return new Response(null,{status:429,headers});
  const counter = env.VIEWS.get(env.VIEWS.idFromName('archive'));
  const result = await counter.fetch('https://counter.internal/');
  if(result.ok) await track(env,{type:'view'});
  return new Response(result.body, {status:result.status,headers:{...headers,'Content-Type':'application/json'}});
}
