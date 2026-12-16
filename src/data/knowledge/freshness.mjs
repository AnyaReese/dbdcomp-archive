export const day = 86400000;
export const stamp = record => record.verifiedOn || record.date || record.collectedOn;
export function stale(date, now = Date.now()) {
  const time = Date.parse(date);
  return !Number.isFinite(time) || Math.floor(now/day)-Math.floor(time/day)>30;
}
export function prioritize(rows, now = Date.now()) {
  return [...rows].sort((a,b)=>Number(stale(stamp(a),now))-Number(stale(stamp(b),now))
    || String(stamp(b)).localeCompare(String(stamp(a))));
}
export function audit(directory, records, now=Date.now()) {
  const old = rows => rows.filter(r=>stale(r.verifiedOn || directory.collectedOn,now)).map(r=>r.team||r.name);
  const teams=old(directory.teams), events=old(directory.organisations.filter(o=>o.fixtures?.length));
  const groups=new Map();
  for(const r of records){
    if(r.role || r.note?.includes('缺席')) continue;
    const key=[r.handle.toLowerCase(),r.date,r.event,r.match||''].join('|');
    if(!groups.has(key)) groups.set(key,new Set());
    groups.get(key).add(r.team);
  }
  return {teams,events,conflicts:[...groups.values()].filter(s=>s.size>1).length};
}
