import {replayWindows} from '/replays.js';
const cloud=!!document.getElementById('google');
const remote=cloud&&location.protocol==='https:';
if(cloud&&!remote){
  document.querySelector('header small').textContent='Google 登录测试 · 仅本机保存';
  document.querySelector('#actions + p').textContent='试发布仅更新本机数据库，不会更新正式站。';
}
let credential;
const $=id=>document.getElementById(id);
const key='dbd-review';
const auth=location.hash.slice(1)||sessionStorage.getItem(key)||'';
if(!cloud){
$('choose').onclick=()=>$('file').click();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(document.querySelector('#login code').textContent);$('copy').textContent='已复制'}
  catch{message('请手动复制下方路径。',true)}
};
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  const match=f.size<4096&&(await f.text()).match(/href="(http:\/\/127\.0\.0\.1:\d+)\/#(vol-\d+\/[a-f0-9]{64})"/);
  if(!match||match[1]!==location.origin)return message('请选择本机审稿目录里的 open.html。',true);
  sessionStorage.setItem(key,match[2]);location.reload();
};
}
history.replaceState(null,'','/');
const [slug,id]=cloud?['vol-20']:auth.split('/');
const node=(tag,text,cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text??'';return el;
};
const message=(text,error=false)=>{$('msg').textContent=text;$('msg').className=error?'error':'';};
const api=async(action,data={})=>{
  const res=await fetch('/review/'+slug,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(cloud?credential:id)},body:JSON.stringify({action,...data})});
  const result=await res.json();
  if(!res.ok)throw Error(res.status===401?'登录已过期或失效。':result.error);
  return result;
};
let doc,blocked=false,queue=Promise.resolve(),pending=0;
const timers=new Map();
function stopSaving(error){
  blocked=true;$('list').inert=false;
  for(const save of timers.values())clearTimeout(save.timer);
  timers.clear();
  const edits=[];
  doc.rows.forEach((row,i)=>{
    const item=$('r'+i);
    const texts=[...item.querySelectorAll('.pair textarea')].map(f=>f.value);
    const note=item.querySelector('details textarea').value;
    if(note!==row.note||texts.some((t,j)=>t!==row.texts[j]))
      edits.push([i?'第 '+i+' 段':'标题',...texts,'批注：'+note].join('\n'));
  });
  document.querySelectorAll('main textarea, main input').forEach(f=>f.readOnly=true);
  document.querySelectorAll('main button').forEach(b=>b.disabled=true);
  message('自动保存已暂停。'+error.message+(edits.length?' 请先下载未保存的修改，再重新打开审稿台。':''),true);
  if(edits.length)$('msg').append(button('下载未保存的修改',()=>{
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([edits.join('\n\n')],{type:'text/plain;charset=utf-8'}));
    a.download=slug+'-unsaved.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }));
}
function run(fn){
  pending++;
  queue=queue.then(async()=>{if(!blocked)await fn()}).catch(stopSaving).finally(()=>pending--);
}
window.onbeforeunload=e=>{if(timers.size||pending||blocked){e.preventDefault();e.returnValue=true}};
function button(text,click,cls=''){
  const b=node('button',text,cls);b.onclick=click;return b;
}
function flush(){
  for(const [i,save] of timers){clearTimeout(save.timer);timers.delete(i);save();}
}
async function update(action,data={}){
  const out=await api(action,{...data,rev:doc.rev});
  Object.assign(doc,out);
  message(timers.size?'正在保存…':remote?'已保存到云端':'已保存到本机');
  sidebar();
}
function command(action,text,data={}){
  if(!confirm(text))return;
  flush();
  run(async()=>{await update(action,data);render()});
}
function activityPanel(actions){
  const labels={assign:'调整分配',save:'保存修改',submit:'提交审核',reopen:'退回修改',confirm:'切换确认',publish:'发布',withdraw:'撤回',rollback:'回滚',restore:'恢复段落',move:'移动',remove:'移除',include:'重新加入',insert:'新增',retry:'重试同步'};
  const panel=node('details');
  panel.append(node('summary','操作记录 · '+doc.history.length));
  panel.ontoggle=()=>{
    if(!panel.open||panel.childElementCount>1)return;
    for(const h of [...doc.history].reverse()){
      const target=h.index===0?'标题':h.index?'第 '+h.index+' 段':h.target?'v'+h.target:h.field?(h.field==='editor'?'编辑':'校对')+' '+(h.assigned||'已撤销'):'';
      panel.append(node('div',[new Date(h.at).toLocaleString(),h.role,h.actor,labels[h.action]||h.action,target].filter(Boolean).join(' · '),'log'));
    }
  };
  actions.append(panel);
}
let polling,deliveryId;
function deliveryPanel(){
  const id=doc.delivery?.id;
  if(!id||deliveryId===id)return;
  deliveryId=id;
  clearTimeout(polling);
  const panel=$('delivery')||node('div');
  panel.id='delivery';panel.setAttribute('role','status');
  $('who').after(panel);panel.textContent='正在核对网站版本…';
  let errors=0;
  const poll=async()=>{
    try{
      const {job,result}=await api('deliveryStatus');
      if(deliveryId!==id)return;
      if(job?.id!==id){panel.textContent='其他窗口已更新发布版本，请在保存后重新打开。';return}
      panel.replaceChildren(node('strong',result.phase));
      if(result.reason)panel.append(node('p',result.reason));
      if(result.phase==='已上线'){
        const a=node('a','阅读英文版 ↗');
        a.href='https://anyareese.me/dbdcomp-archive/en/issues/vol-20/';a.target='_blank';a.rel='noopener';
        panel.append(a);return;
      }
      if(result.phase==='已撤回')return;
      if(result.run){
        const a=node('a','查看失败步骤 ↗');
        a.href='https://github.com/AnyaReese/dbdcomp-archive/actions/runs/'+result.run;a.target='_blank';a.rel='noopener';panel.append(a);
      }
      if(result.phase!=='发布中'&&doc.isReviewer)return;
      if(result.phase!=='发布中'){
        const retry=button('重试同步',()=>command('retry','重新同步当前公开版本？不会更改稿件。'));
        retry.disabled=blocked||Date.now()-job.at<60000;
        panel.append(retry);
        if(retry.disabled)setTimeout(()=>{retry.disabled=blocked},Math.max(0,job.at+61000-Date.now()));
        return;
      }
    }catch(e){
      if(deliveryId!==id)return;
      panel.textContent='暂时无法核对发布状态。'+e.message;
      if(e.message.includes('登录')||++errors>=3)return;
    }
    polling=setTimeout(poll,15000);
  };
  poll();
}
function sidebar(){
  const total=doc.rows.filter(r=>!r.removed).length,done=doc.rows.filter(r=>r.done).length;
  $('progress').max=total;$('progress').value=done;
  $('count').textContent='已确认 '+done+' / '+total+'（含标题）';
  $('who').textContent=(doc.admin?'主编':doc.isReviewer?'校对':'编辑')+' · '+({editing:'审核中',submitted:'待发布',published:remote?'已定稿':'已在本机试发布'})[doc.status];
  $('next').disabled=done===total;
  $('preview').disabled=$('remove').disabled=!doc.editor;
  const actions=$('actions');actions.replaceChildren();
  if(remote)deliveryPanel();
  if(doc.admin)activityPanel(actions);
  if(doc.admin){
    if(doc.live)actions.append(button(remote?'撤回英文版':'撤回试发布',()=>command('withdraw','撤回当前英文版？保留历史版本和中文原稿。')));
    if(doc.versions?.length){
      const versions=node('details');versions.append(node('summary','发布历史 · '+doc.versions.length));
      for(const v of [...doc.versions].reverse()){
        const item=node('div','v'+v.id+' · '+v.role+' · '+new Date(v.at).toLocaleString()+(doc.live===v.id?' · 当前发布':''),'log');
        item.append(button('查看',()=>readEdition(v)));
        if(doc.live!==v.id)item.append(button('恢复',()=>command('rollback','恢复 v'+v.id+' 并生成新的发布版本？',{target:v.id})));
        versions.append(item);
      }
      actions.append(versions);
    }
  }
  if(doc.isReviewer)return;
  if(doc.status==='editing'){
    const submit=button('提交审核',()=>command('submit','提交后译文会锁定，确定提交？'),'primary');
    submit.disabled=done!==total||total<2;actions.append(submit);
  }
  if(doc.status==='submitted'){
    const changes=node('details');changes.append(node('summary','查看相对机翻的改动'));
    for(const i of doc.order){
      const row=doc.rows[i],before=doc.source[i].original.join(' '),after=row.texts.join(' ');
      if(row.removed||before!==after||doc.order.indexOf(i)!==i){
        changes.append(node('div',(i||'标题')+' · '+(row.removed?'已移除':doc.order.indexOf(i)!==i?'位置已调整':'已修改'),'log'),node('del',before));
        if(!row.removed)changes.append(node('p',after));
      }
    }
    actions.append(changes);
  }
  if(doc.status==='submitted')actions.append(button(remote?'发布英文稿':'试发布英文稿',()=>command('publish',remote?'确认公开本期英文稿？':'仅在本机试发布，正式站不会更新。继续？'),'primary'));
  if(doc.status==='published')actions.append(button('阅读发布版',()=>readEdition(),'primary'));
  if(doc.admin&&doc.status!=='editing')actions.append(button('退回修改',()=>command('reopen','重新打开本期稿件？')));
}
$('full').onclick=()=>{flush();run(readEdition)};
function videos(src, english=true){return replayWindows(src.nodes, english)}
function structure(action,index){
  if(action==='remove'&&!confirm('从英文版移除这段？中文原文不变，可随时恢复。'))return;
  flush();
  $('list').inert=true;
  run(async()=>{
    await update(action,{index});
    const id=doc.history.at(-1).index;
    const item=card(doc.source[id],id);
    if(action==='insert')$('r'+index).after(item);
    else $('r'+index).replaceWith(item);
    $('list').inert=false;
    item.querySelectorAll('.pair textarea').forEach(resize);
    item.scrollIntoView({block:'nearest'});
    if(action==='insert')item.querySelector('textarea').focus({preventScroll:true});
  });
}
function readEdition(snapshot=doc){
  const dialog=node('dialog');
  dialog.setAttribute('aria-label','全文预览');
  const toolbar=node('nav'),body=node('section',null,'edition');
  const modes=[['en','英文'],['zh','中文'],['both','中英对照']];
  const controls=modes.map(([mode,label])=>button(label,()=>show(mode)));
  const close=button('返回审稿',()=>dialog.close());
  toolbar.append(...controls,close);
  dialog.append(toolbar,body);
  let target;
  function line(src,i,lang){
    const text=node(({title:'h1',heading:'h2',image:'small'})[src.type]||'div');
    text.lang=lang;
    let previous='';
    src.nodes.forEach((n,j)=>{
      const value=lang==='en'?snapshot.rows[i].texts[j]:n.text;
      if(lang==='en'&&previous&&!/[\s(\[“‘/-]$/.test(previous)&&! /^[\s.,!?;:)\]’”]/.test(value))text.append(' ');
      const link=/^https?:\/\//.test(n.href);
      const part=node(link?'a':n.bold?'strong':'span',value);
      if(link){part.href=n.href;part.target='_blank';part.rel='noopener noreferrer'}
      text.append(part);previous=value;
    });
    return text;
  }
  function show(mode){
    const top=toolbar.getBoundingClientRect().bottom;
    const index=[...body.children].findIndex(el=>el.getBoundingClientRect().bottom>top);
    controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(modes[i][0]===mode)));
    dialog.classList.toggle('dual',mode==='both');
    body.replaceChildren();
    snapshot.order.forEach(i=>{
      const src=doc.source[i],removed=snapshot.rows[i].removed;
      if((src.extra&&removed)||(mode==='zh'&&src.extra)||(mode==='en'&&removed))return;
      const block=node('section',null,'passage');
      if(src.type==='image'){
        const img=node('img');img.src=cloud?'https://anyareese.me/dbdcomp-archive/images/issues/vol-20/01.jpg':'data:image/jpeg;base64,'+doc.photo;
        img.alt=mode==='zh'?src.nodes[0].text:snapshot.rows[i].texts[0];block.append(img);
      }
      if(mode!=='en')block.append(src.extra?node('small','英文新增'):line(src,i,'zh'));
      if(mode!=='zh')block.append(removed?node('small','英文版已移除'):line(src,i,'en'));
      block.append(videos(src,mode!=='zh'));
      const jump=button(i?String(i).padStart(2,'0'):'题',()=>{target=i;dialog.close()});
      jump.title='回到这段审稿';jump.setAttribute('aria-label','回到审稿 · '+(i||'标题'));
      if(snapshot===doc)block.append(jump);body.append(block);
    });
    if(index>=0)dialog.scrollTop=body.children[Math.min(index,body.children.length-1)].offsetTop-toolbar.offsetHeight;
  }
  dialog.onclose=()=>{
    dialog.remove();
    if(target!==undefined){
      const item=$('r'+target);
      item.scrollIntoView({block:'start'});
      item.querySelector('textarea').focus({preventScroll:true});
    }
  };
  show('en');document.body.append(dialog);dialog.showModal();
}
function card(src,i){
  const row=doc.rows[i],locked=doc.status!=='editing'||!!row.removed;
  const article=node('article');article.id='r'+i;
  const top=node('div',null,'top');
  top.append(node('span',(i?String(i).padStart(2,'0')+' · ':'')+({title:'标题',heading:'小标题',image:'图片说明',paragraph:'正文'})[src.type]+'　中文原文 / 英文译稿'));
  if(row.removed){
    article.classList.add('removed');
    top.append(node('span','英文版已移除'));
    if(doc.status==='editing')top.append(button('恢复到英文版',()=>structure('include',i)));
  }
  if(src.extra)top.firstChild.textContent=i+' · 英文新增';
  const check=button('',()=>{
    flush();run(async()=>{
      if(fields.some((f,j)=>!f.value.trim()&&(src.extra||src.original[j].trim())))return message('请先补齐英文。',true);
      await update('confirm',{index:i});paint();
    });
  });
  function paint(){
    const done=doc.rows[i].done;
    check.textContent=done?'✓ 已确认':'确认本段';
    check.className=done?'':'primary';article.classList.toggle('done',done);
  }
  check.disabled=locked;check.hidden=!!row.removed;top.append(check);article.append(top);paint();
  if(src.type==='image'){const img=node('img');img.src=cloud?'https://anyareese.me/dbdcomp-archive/images/issues/vol-20/01.jpg':'data:image/jpeg;base64,'+doc.photo;article.append(img)}
  const note=node('textarea');note.placeholder='给其他审稿人留言…';note.value=row.note;note.readOnly=locked;
  function changed(){
    message('正在保存…');
    clearTimeout(timers.get(i)?.timer);
    const save=()=>{
      timers.delete(i);
      const data={index:i,texts:fields.map(f=>f.value),note:note.value};
      run(async()=>{await update('save',data);paint()});
    };
    save.timer=setTimeout(save,2000);timers.set(i,save);
  }
  note.oninput=changed;
  const fields=src.nodes.map((n,j)=>{
    const pair=node('div',null,'pair');
    const zh=node(n.href?'a':'div',n.text);
    if(/^https?:\/\//.test(n.href)){zh.href=n.href;zh.target='_blank';zh.rel='noopener noreferrer'}
    const field=node('textarea');field.value=row.texts[j];field.lang='en';field.readOnly=locked;
    field.setAttribute('aria-label','英文 '+i+'-'+(j+1));
    field.oninput=()=>{resize(field);changed()};
    pair.append(zh,field);article.append(pair);return field;
  });
  const notes=node('details');notes.append(node('summary',row.note?'查看批注':'添加批注'),note);
  const log=node('details');log.append(node('summary','原始机翻与修改记录'));
  log.ontoggle=()=>{
    if(!log.open)return;
    log.replaceChildren(log.firstChild,node('div',src.original.join(' '),'log'));
    doc.history.forEach((h,entry)=>{
      if(h.index!==i||!h.before)return;
      const line=node('div',new Date(h.at).toLocaleString()+' · '+h.role+' 操作前\n'+h.before.texts.join(' ')+'\n'+h.before.note,'log');
      if(!locked&&!blocked)line.append(button('恢复此版',()=>command('restore','恢复这段译文和批注？',{index:i,entry})));
      log.append(line);
    });
  };
  if(!row.removed)article.append(videos(src));
  article.append(notes,log);
  if(!locked){
    const tools=node('div',null,'tools');
    tools.append(button('＋ 在下方新增英文段落',()=>structure('insert',i)));
    if(i){
      tools.append(button('从英文版移除',()=>structure('remove',i)));
      for(const delta of [-1,1])tools.append(button(delta<0?'↑ 上移':'↓ 下移',()=>{
        const visible=doc.order.filter(id=>id&&!doc.rows[id].removed);
        if(!visible[visible.indexOf(i)+delta])return message('已经在首段或末段。');
        flush();$('list').inert=true;
        run(async()=>{await update('move',{index:i,delta});render();$('list').inert=false;$('r'+i).scrollIntoView({block:'center'})});
      }));
    }
    article.append(tools);
  }
  return article;
}
function resize(el){el.style.height='auto';el.style.height=el.scrollHeight+4+'px'}
function fit(){document.querySelectorAll('.pair textarea').forEach(resize)}
function render(){
  $('title').textContent=slug.replace('vol-','Vol. ');
  $('manage').hidden=!doc.admin;$('email').value=doc.editor||'';$('proof').value=doc.reviewer||'';$('preview').hidden=cloud;
  $('list').replaceChildren(...doc.order.map(i=>card(doc.source[i],i)));sidebar();fit();
}
$('next').onclick=()=>{flush();run(()=>{const i=doc.order.find(i=>!doc.rows[i].removed&&!doc.rows[i].done);$('r'+i)?.scrollIntoView()})};
$('proofSave').onclick=()=>command('assign','保存本期校对权限？',{role:'reviewer',email:$('proof').value});
$('proofClear').onclick=()=>command('assign','撤销校对权限？',{role:'reviewer',email:''});
$('assign').onclick=()=>command('assign','保存本期编辑权限？不会发出邮件。',{email:$('email').value});
$('remove').onclick=()=>command('assign','撤销本期编辑权限？',{email:''});
$('preview').onclick=()=>{
  const win=window.open('about:blank','_blank');
  if(!win)return message('请允许本机页面打开新标签页。',true);
  win.opener=null;flush();run(async()=>{const data=await api('preview');win.location.replace('/#'+slug+'/'+data.id)});
};
window.addEventListener('resize',fit);
async function openReview(){
try{
  if(!cloud&&!auth)throw Error('本机试用 · 需要登录');
  doc=await api('read');
  if(cloud){$('login').hidden=true;$('logout').hidden=false;}
  if(doc.initialize){
    $('importer').hidden=false;
    message('尚未导入。');
    if(!remote&&doc.localSeed){
      $('importer').append(button('载入本机 Vol. 20 副本',async()=>{
        try{
          await api('initializeLocal');location.reload();
        }catch(e){message(e.message,true)}
      },'primary'));
    }
    $('seed').onchange=async()=>{
      try{
        const {source,draft,editor}=JSON.parse(await $('seed').files[0].text());
        if(!confirm('导入 Vol. 20 并分配编辑权限？不会发信。'))return;
        await api('initialize',{source,draft,editor});location.reload();
      }catch(e){message(e.message,true)}
    };
  }else{
  doc.order??=doc.rows.map((_,i)=>i);if(!cloud)sessionStorage.setItem(key,auth);
document.querySelector('main').hidden=false;render();
  message(remote?'自动保存已开启 · 云端':doc.admin?'自动保存已开启 · 仅保存在这台电脑':'编辑试用 · 修改会保存到本机同一份草稿');
  }
}catch(e){
  if(!cloud)sessionStorage.removeItem(key);
  if(cloud){message(e.message,true)}else{
  $('login').hidden=false;
  message(auth?'登录已失效，请重新选择本机登录文件。':e.message,!!auth);}
}

}
async function signIn(){
  $('login').hidden=false;
  $('logout').onclick=()=>{
    flush();
    queue.then(()=>{if(!blocked&&!timers.size){credential=null;location.reload()}});
  };
  const {clientId}=await (await fetch('/login-config')).json();
  if(!clientId)throw Error('尚未配置 Google 登录。');
  const script=node('script');
  script.src='https://accounts.google.com/gsi/client';
  script.onerror=()=>message('Google 登录加载失败，请刷新重试。',true);
  script.onload=()=>{
    google.accounts.id.initialize({client_id:clientId,auto_select:false,callback:async result=>{
      credential=result.credential;
      await openReview();
    }});
    google.accounts.id.renderButton($('google'),{theme:'outline',size:'large',text:'signin_with'});
    message('请登录以查看分配给你的稿件。');
  };
  document.head.append(script);
}
if(cloud)signIn().catch(e=>message(e.message,true));
else openReview();
