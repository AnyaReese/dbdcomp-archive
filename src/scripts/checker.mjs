import {renderNotes,renderBans} from './restrictions.mjs';
import mapsByName from '../data/balance-maps.json';
import {tierLabels} from '../data/balance.mjs';
import {localizeGear,localizeOffering,killerName,perkName,perkSlot,gearSlot,refreshGear,showKiller} from './perk-picker.mjs';
import {newerThanRules,rulesFor,optionsFor,conflicts} from '../data/balance.mjs';
const en=document.documentElement.lang==='en';
const t=(zh,english)=>en?english:zh;
const byId=id=>document.getElementById(id);
const profile=byId('profile'), killer=byId('killer'), result=byId('result'), builds=byId('builds');
const labels={perk:t('技能','Perk'),item:t('道具','Item'),addon:t('配件','Add-on'),offering:t('祭品','Offering')};
const perks=new Map();
const root=import.meta.env.BASE_URL.replace(/\/?$/,'/')+'balance-data/';
const load=async file=>{
  const r=await fetch(root+file);
  if(!r.ok) throw Error('Unavailable');
  return r.json();
};
let data, rules, rows=[], generation=0;
function textNode(tag,text){
  const node=document.createElement(tag);node.textContent=text;return node;
}
function selected(){
  return rows.map(row=>{
    const slots={perk:[],item:[],addon:[],offering:[]};
    for(const input of row.fields) if(input.value!=='') slots[input.dataset.kind].push(Number(input.value));
    return {slots,rules:row.rules,options:row.options};
  });
}
function check(){
  const messages={ban:t('禁用','Banned'),combo:t('禁用组合','Banned combination'),duplicate:t('重复装备','Duplicate'),team:t('超过全队携带上限','Team limit exceeded')};
  const current=selected();
  const issues=conflicts(current,rules.MaxPerkRepetition);
  const warnings=issues.map(([i,code,items])=>rows[i].title+' · '+messages[code]+' · '+items.join(' + '));
  if(rules.KillerOverride[killer.value].IsDisabled) warnings.unshift(t('此规则下禁用该杀手','Killer disabled in this ruleset'));
  for(const [i,row] of rows.entries()) for(const input of row.fields){
    const name=input.querySelector('span').textContent;
    input.classList.toggle('bad',input.value!=='' && issues.some(([j,,items])=>j===i&&items.includes(name)));
  }
  const pending=[...new Set(current.flatMap(r=>r.slots.perk).filter(id=>newerThanRules(perks.get(id),rows[0].version)&&!issues.some(([,code,names])=>code==='ban'&&names.includes(perkName(perks.get(id))))))];
  if(pending.length)warnings.push(pending.map(id=>perkName(perks.get(id))).join(' / ')+t(' 上线晚于规则版本，请向主办方确认能否携带。',' released after this ruleset. Check eligibility with the organizer.'));
  const total=current.flatMap(r=>Object.values(r.slots).flat()).length;
  result.classList.toggle('warn',warnings.length>0);
  result.textContent=warnings.length?warnings.join('\n'):total?t('已检查 '+total+' 个槽位，未发现规则冲突。','No conflicts in '+total+' selected slots.'):t('请选择配装，系统会即时检查冲突。','Choose a build to check it as you go.');
}
function render(keep=true){
  const old=keep?selected():[];
  if(keep) rows.forEach((r,i)=>{for(const kind of ['perk','addon'])old[i].slots[kind]=r.fields.filter(f=>f.dataset.kind===kind).map(f=>f.value===''?undefined:Number(f.value))});
  const k=rules.KillerOverride[killer.value];
  if(old[0] && builds.dataset.killer!==k.Name) old[0].slots.addon=[];
  builds.dataset.killer=k.Name;
  showKiller(killer,rules,data.portraits);
  const info=data.profiles[profile.value];
  byId('rules-source').href=info.source;
  const mapList=textNode('div',t('地图','Maps')+' · '+(k.Map.length?'':'—'));
  mapList.className='map-list';
  for(const id of k.Map){
    const name=data.maps.find(m=>m.ID===Number(id))?.Name??'#'+id;
    const map=mapsByName[name];
    const title=en?name:map?.zh||name;
    if(!map?.image){mapList.append(textNode('span',title));continue}
    const chip=document.createElement('button'), img=new Image();
    chip.className='map-chip';chip.setAttribute('aria-haspopup','dialog');
    img.src=root+map.image;img.alt='';
    img.onerror=()=>{chip.replaceWith(textNode('span',title))};
    const caption=textNode('span',title);
    if(!en)caption.append(textNode('small',name));
    chip.append(img,caption);
    chip.onclick=()=>{
      const modal=byId('map-dialog');
      byId('map-title').textContent=en?name:title+' · '+name;
      modal.querySelector('img').src=img.src;
      modal.querySelector('a').href=map.url;
      modal.querySelector('button').onclick=()=>modal.close();
      modal.onclick=e=>{if(e.target===modal)modal.close()};
      modal.showModal();
    };
    mapList.append(chip);
  }
  const tiers=[false,true].map(side=>tierLabels(rules,k,side).join(' + ')||'—');
  byId('summary').replaceChildren(mapList,...[
    ...(tiers.every(v=>v==='—')?[]:[tiers[0]===tiers[1]?t('赛事分级 ','Tournament tier ')+tiers[0]:
      t('杀手 ','Killer ')+tiers[0]+t(' / 逃生者 ',' / Survivors ')+tiers[1]]),
    t('同一技能全队上限 ','Team perk limit ')+rules.MaxPerkRepetition,
    k.AntiFacecampPermitted?t('允许防贴脸机制','Anti-facecamp allowed'):t('禁用防贴脸机制','Anti-facecamp prohibited'),
    t('规则版本 ','Version ')+new Date(info.version*1000).toISOString().slice(0,10)
  ].map(s=>textNode('span',s)));
  renderNotes(rules.GlobalNotes,k.KillerNotes);
  builds.replaceChildren();rows=[];
  for(let i=0;i<(info.id===92?2:5);i++){
    const role=i?'Survivor':'Killer', title=i?t('逃生者 ','Survivor ')+i:t('杀手','Killer')+' · '+killerName(k.Name);
    const policy=rulesFor(rules,k,role);
    const opts=optionsFor(data,k,role,policy,old[i]?.slots.item[0]);
    for(const option of opts.perk) option[1]=perkName(perks.get(option[0]));
    opts.offering.forEach(localizeOffering);
    localizeGear(opts.item,'items');
    localizeGear(opts.addon,i?'addons':k.Name);
    const row={version:info.version,title,rules:policy,options:opts,fields:[]};
    rows.push(row);
    const panel=document.createElement('fieldset'), slots=document.createElement('div');
    slots.className='slots';panel.append(textNode('h2',title),slots);builds.append(panel);
    for(const [kind,count] of Object.entries({perk:4,item:i?1:0,addon:2,offering:1})){
      for(let n=0;n<count;n++){
        if(kind==='perk'){
          const slot=perkSlot(labels.perk+' '+(n+1),old[i]?.slots.perk[n],row,rows,rules.MaxPerkRepetition,perks,check);
          row.fields.push(slot); slots.append(slot); continue;
        }
        const slot=gearSlot(kind,labels[kind]+(count>1?' '+(n+1):''),old[i]?.slots[kind][n],row,input=>{
          if(kind==='item'){
            opts.addon=optionsFor(data,k,role,policy,input.value===''?undefined:Number(input.value)).addon;
            localizeGear(opts.addon,'addons');
            for(const a of row.fields.filter(x=>x.dataset.kind==='addon'))refreshGear(a,opts.addon);
          }
          check();
        });
        row.fields.push(slot);slots.append(slot);
      }
    }
  }
  renderBans(rows,perks);
  check();
}
function failed(){
  builds.replaceChildren();rows=[];killer.disabled=true;byId('clear').disabled=true;
  result.classList.add('warn');result.textContent=t('读取规则失败，请刷新或选择其他赛事。','Rules unavailable. Reload or select another event.');
}
async function switchProfile(){
  const id=++generation;
  const previous=rules?.KillerOverride[killer.value]?.Name;
  killer.disabled=true;byId('clear').disabled=true;builds.inert=true;
  byId('summary').replaceChildren();byId('notes').hidden=byId('restrictions').hidden=true;
  result.textContent=t('正在读取规则…','Loading rules…');
  try{
    const next=await load(data.profiles[profile.value].file);
    if(id!==generation)return;
    rules=next;
    const index=rules.KillerOverride.findIndex(k=>k.Name===previous);
    killer.value=String(index>=0?index:rules.KillerOverride.findIndex(k=>!k.IsDisabled));
    byId('restrictions').hidden=false;
    render();builds.inert=false;killer.disabled=false;byId('clear').disabled=false;
  }catch(error){if(id===generation)failed();console.error(error)}
}
async function init(){
  data=await load('catalog.json');
  for(const p of data.perks) perks.set(p.id,p);
  profile.replaceChildren(...data.profiles.map((p,i)=>new Option(en?p.name:p.name.replace('Crossping','跨区延迟平衡'),i)));
  profile.disabled=false;profile.onchange=switchProfile;
  killer.onchange=()=>render();
  byId('clear').onclick=()=>render(false);
  await switchProfile();
}
init().catch(failed);
