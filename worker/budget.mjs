// Reserve before sending, including on timeout. Serialized by ArchiveMonitor.
export function reserve(state,now,tier,limit){
  const date=new Date(now).toISOString();
  const period=tier==='paid'?date.slice(0,7):date.slice(0,10);
  const cost=tier==='paid'?2:1;
  if(!Number.isSafeInteger(limit)||limit<cost)return false;
  state.pool??={};
  const bucket=state.pool[tier]?.period===period?state.pool[tier]:{period,used:0};
  if(bucket.used+cost>limit)return false;
  bucket.used+=cost;
  state.pool[tier]=bucket;
  return true;
}
