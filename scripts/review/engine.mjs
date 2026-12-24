export const fail=(code,message)=>{throw Object.assign(Error(message),{code})};
export function review({source,draft,version,owner,editor},saved){
const {slug}=source;
if(draft.slug!==slug||draft.version!==version||draft.status!=='ready'||draft.draft.length!==source.blocks.length)throw Error('Draft mismatch');
const rows=[{type:'title',nodes:[{text:source.title}]},...source.blocks].map((b,i)=>{
  const nodes=b.nodes||[{text:b.alt}];
  const value=i?draft.draft[i-1]:draft.title;
  const original=Array.isArray(value)?value:[value];
  if(nodes.length!==original.length||original.some(t=>typeof t!=='string'))throw Error('Invalid block '+i);
  return {type:b.type,nodes,original};
});
let state=saved??{version,editor,rev:0,status:'editing',history:[],rows:rows.map(r=>({texts:r.original,note:'',done:false}))};
if(state.version!==version)throw Error('Review belongs to another source version');
// Row IDs never move. English-only rows are appended to storage, then placed in reading order.
state.order??=state.rows.map((_,i)=>i);
const extraSource=()=>({type:'paragraph',nodes:[{text:'英文独有段落'}],original:[''],extra:true});
function edition(state){
  const result={slug,version,title:state.rows[0].texts[0]};
  const ids=state.order.filter(i=>i&&!state.rows[i].removed);
  if(ids.length===rows.length-1&&ids.every((id,i)=>id===i+1)){
    result.draft=ids.map(id=>Array.isArray(draft.draft[id-1])?state.rows[id].texts:state.rows[id].texts[0]);
  }else{
    // Never pass non-aligned articles to the positional public renderer.
    result.format='english-blocks-v1';
    result.sourceIds=ids.map(id=>id<rows.length?id-1:null);
    result.blocks=ids.map(id=>{
      const row=state.rows[id],src=source.blocks[id-1];
      if(!src)return {type:'paragraph',nodes:[{type:'text',text:row.texts[0]}]};
      if(src.type==='image')return {...src,alt:row.texts[0]};
      return {...src,nodes:src.nodes.map((n,j)=>({...n,text:row.texts[j]}))};
    });
  }
  return result;
}
state.versions??=[];
state.live??=null;
state.reviewer??='';
function apply(input,admin,reviewer,actor){
  if(reviewer&&['publish','submit','assign','rollback','withdraw','reopen'].includes(input.action))fail(403,'仅限编辑或主编。');
  if(input.rev!==state.rev)fail(409,'其他窗口已更新，请复制未保存的内容后刷新。');
  const {action,index}=input;
  const next=structuredClone(state);
  const row=next.rows[index];
  const record={action,actor,role:admin?'主编':reviewer?'校对':'编辑',at:Date.now()};
  if(action==='retry'&&!reviewer&&(state.delivery||state.live)){
    if(Date.now()-(state.delivery?.at??0)<60000)fail(429,'请稍后重试。');
  }else if(action==='assign'&&admin){
    const email=String(input.email??'').trim().toLowerCase();
    if(email&&(email===owner||email.length>254||!/^\S+@[^@\s]+\.\S+$/.test(email)))fail(400,'请填写有效的编辑邮箱。');
    const field=input.role==='reviewer'?'reviewer':'editor';
    if(email&&email===state[field==='editor'?'reviewer':'editor'])fail(400,'同一邮箱不能同时担任两个角色。');
    record.field=field;record.assigned=email;next[field]=email;
  }else if(action==='withdraw'&&admin&&state.live){
    next.live=null;
    if(state.status==='published')next.status='editing';
  }else if(action==='rollback'&&admin){
    const target=state.versions.find(v=>v.id===input.target);
    if(!target)fail(400,'找不到该版本。');
    record.target=target.id;
    // Restore only the public selection. Never overwrite an active draft or reuse row IDs.
    if(state.status==='published'){
      next.rows=structuredClone(target.rows);
      next.order=[...target.order];
      for(let i=target.rows.length;i<state.rows.length;i++){
        next.rows.push({...state.rows[i],removed:true,done:false});
        next.order.push(i);
      }
    }
  }else if(action==='submit'&&state.status==='editing'&&state.rows.every(r=>r.removed||r.done)&&state.rows.some((r,i)=>i&&!r.removed)){
    next.status='submitted';
  }else if(action==='publish'&&state.status==='submitted'){
    next.status='published';
  }else if(action==='reopen'&&admin&&state.status!=='editing'){
    next.status='editing';
  }else if(state.status==='editing'&&action==='move'&&Number.isInteger(index)&&index>0&&row&&!row.removed){
    const visible=next.order.filter(id=>id&&!next.rows[id].removed);
    const neighbor=visible[visible.indexOf(index)+input.delta];
    if(![-1,1].includes(input.delta)||!neighbor)fail(400,'不能继续移动。');
    const a=next.order.indexOf(index),b=next.order.indexOf(neighbor);
    [next.order[a],next.order[b]]=[next.order[b],next.order[a]];
    row.done=false;
    record.index=index;
  }else if(state.status==='editing'&&Number.isInteger(index)&&row&&action==='insert'){
    record.index=next.rows.length;
    next.rows.push({texts:[''],note:'',done:false});
    next.order.splice(next.order.indexOf(index)+1,0,record.index);
  }else if(state.status==='editing'&&Number.isInteger(index)&&index>0&&row&&
    ((action==='remove'&&!row.removed)||(action==='include'&&row.removed))){
    record.index=index;row.removed=action==='remove';row.done=false;
  }else if(state.status==='editing'&&Number.isInteger(index)&&row&&!row.removed&&['save','confirm','restore'].includes(action)){
    record.index=index;
    record.before=structuredClone(row);
    if(action==='save'){
      const {texts,note}=input;
      if(!Array.isArray(texts)||texts.length!==row.texts.length||texts.some(t=>typeof t!=='string'||t.length>16000)||typeof note!=='string'||note.length>3000)fail(400,'段落格式错误或内容过长。');
      if(texts.some((t,i)=>t!==row.texts[i]))row.done=false;
      row.texts=texts;row.note=note;
    }else if(action==='confirm'){
      if(row.texts.some((t,i)=>!t.trim()&&(!rows[index]||rows[index].original[i].trim())))fail(400,'请补齐英文后再确认。');
      row.done=!row.done;
    }else{
      const old=state.history[input.entry];
      if(!old||old.index!==index||!old.before)fail(400,'找不到该版本。');
      next.rows[index]={...old.before,done:false};
    }
  }else fail(403,'没有权限或尚未完成逐段确认。');
  if(['publish','rollback'].includes(action)){
    const snapshot=action==='rollback'?state.versions.find(v=>v.id===input.target):next;
    next.live=state.rev+1;
    next.versions.push({id:next.live,at:record.at,role:record.role,target:record.target,rows:structuredClone(snapshot.rows),order:[...snapshot.order]});
  }
  if(['publish','rollback','withdraw','retry'].includes(action)){
    next.delivery={id:crypto.randomUUID(),at:record.at};
  }
  next.history.push(record);
  next.rev++;
  state=next;
}
function request(input,email){
  const admin=email===owner, reviewer=!admin&&email===state.reviewer;
  if(!email||(!admin&&!reviewer&&email!==state.editor))fail(403,'没有本期权限。');
  if(input.action!=='read')apply(input,admin,reviewer,email);
  const {versions,editor:assigned,reviewer:proof,...data}=state;
  const view={...data,admin,isReviewer:reviewer,slug,source:state.rows.map((_,i)=>rows[i]||extraSource())};
  if(admin)Object.assign(view,{editor:assigned,reviewer:proof,versions});
  else view.history=data.history.map(({actor,assigned,...rest})=>rest);
  return view;
}
return {request,get state(){return state},published(){
  const live=state.versions.find(v=>v.id===state.live);
  return live?edition(live):null;
}};
}
