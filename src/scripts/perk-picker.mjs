import offeringEffects from '../data/offering-effects.json';
import gear from '../data/balance-gear.json';
import stats from '../data/perk-ratings.json';
import {tierLabels,newerThanRules} from '../data/balance.mjs';
import translations from '../data/balance-zh.json';
const english = document.documentElement.lang === 'en';
const t = (zh,en) => english ? en : zh;
const dialog = document.getElementById('perk-dialog');
const grid = dialog.querySelector('.perk-grid');
const search = dialog.querySelector('input[type=search]');
const all = dialog.querySelector('input[type=checkbox]');
const tierFilter=dialog.querySelector('[data-tier]');
const sortOrder=dialog.querySelector('[data-order]');
const info=dialog.querySelector('.rating-info');
const preview=dialog.querySelector('[data-preview]');
const effect=dialog.querySelector('.perk-effect');
function badge(grade){
  const node=label('span',grade);
  node.className='tier-badge';node.dataset.grade=grade;
  return node;
}
function describe(choice){
  const metric=choice.metric;
  if(choice.gear){
    effect.replaceChildren(label('strong',choice.name),label('span',t(metric.zh,metric.en)));
    effect.scrollTop=0;
    return;
  }
  const grade=metric.tier ? [metric.tier,t('携带率 ','Pick rate ')+metric.pick+'%',metric.games.toLocaleString()+t(' 场',' games')].join(' · '):t('未评级','Unrated');
  effect.replaceChildren(label('strong',[choice.name,choice.owner,grade].join(' · ')),...(choice.verify?[label('strong',t('技能上线晚于规则版本，请向主办方确认能否携带。','This perk postdates the rules. Check with the organizer.'))]:[]),label('span',english?metric.en:metric.zh));
  effect.scrollTop=0;
}
const count = dialog.querySelector('output');
const clear = dialog.querySelector('[data-remove]');
const normalize = text => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu,'');
const nicknames = {'Dead Hard':'DH 钢筋','Sprint Burst':'弹射 起跑 SB','Borrowed Time':'怀表 BT','Will to Live':'打击 DS 毁灭打击','Barbecue & Chili':'烧烤 BBQ','Hex: No one Escapes Death':'一刀斩 NOED','Adrenaline':'大心脏','Windows of Opportunity':'板窗 雷达','A Nurse\'s Calling':'护士眼','Keep Them Waiting':'擦刀 STBFL','See How They Run':'蜘蛛 PWYF'};
export const killerName = name => !english && translations.killers[name] ? translations.killers[name]+' · '+name : name;
export function localizeGear(options,owner){
  for(const option of options){
    const original=option[1], details=gear[owner]?.[original];
    if(!details)continue;
    option[1]=t(details.name,details.current||original);
    option[4]=original;
    option[5]=details;
  }
}
export function localizeOffering(option){
  const original=option[1];
  option[4]=original;
  option[5]=offeringEffects[original];
  if(!english) option[1]=translations.offerings[original] || original;
}
export const perkName = perk => english ? perk.name : translations.perks[perk.name]?.zh || perk.name;
export function perkOwner(perk){
  const owner=translations.perks[perk.name]?.owner;
  if(!perk.character)return t('通用技能','General perk');
  if(owner==='通用'){
    const origin=translations.killers[perk.character]||({'Laurie Strode':'劳丽·斯特罗德'})[perk.character]||perk.character;
    return t('通用技能（原属'+origin+'）','General perk (formerly '+perk.character+')');
  }
  return t(owner||perk.character,perk.character);
}
function icon(id,path='perks/'+id+'.webp'){
  const image = new Image();
  image.loading='lazy';
  image.alt='';
  image.src=import.meta.env.BASE_URL.replace(/\/?$/,'/')+'balance-data/'+path;
  image.onerror=()=>image.remove();
  return image;
}
function label(tag,text){
  const el=document.createElement(tag);el.textContent=text;return el;
}
function openPicker(slot,row,rows,limit,perks,check){
  const current = slot.value;
  const choices = row.options.perk.map(([id,name,banned])=>{
    const perk=perks.get(id), loc=translations.perks[perk.name];
    const equipped=r=>r.fields.filter(f=>f!==slot && f.dataset.kind==='perk' && f.value!=='').map(f=>Number(f.value));
    const own=equipped(row);
    const reason=banned?t('禁用','Banned'):
      own.includes(id)?t('已装备','Equipped'):
      row.rules.combos.some(c=>c.includes(id)&&c.every(x=>x===id||own.includes(x)))?t('组合冲突','Combination'):
      perk.survivorPerk && rows.slice(1).filter(r=>equipped(r).includes(id)).length>=limit?t('全队已满','Team limit'): '';
    const keywords=normalize([name,perk.name,perk.character,loc?.zh,loc?.alias,loc?.owner,perkOwner(perk),nicknames[perk.name]].join(' '));
    const metric=stats.perks[perk.name]||{};
    return {id,name,reason,keywords,metric,grade:metric.tier||'—',owner:perkOwner(perk),verify:!banned&&newerThanRules(perk,row.version),other:english?'':perk.name};
  }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.name.localeCompare(b.name,english?'en':'zh-CN'));
  function choose(value){
    slot.value=value;
    slot.replaceChildren();
    const perk=perks.get(Number(value));
    if(value==='')slot.append(label('b','＋'),label('span',slot.dataset.label));
    else slot.append(icon(value),label('span',perkName(perk)));
    slot.setAttribute('aria-label',slot.dataset.label+(value===''?'':' · '+perkName(perk)));
    dialog.close();
    check();
  }
  showChoices(row.title+' · '+slot.dataset.label,current,choices,choose,'perk');
}
function showChoices(title,current,choices,choose,kind){
  dialog.dataset.kind=kind;
  search.placeholder=kind==='perk'?t('输入中英文技能名、角色或简称','Search perks, characters or aliases'):
    kind==='killer'?t('搜索杀手中英文名','Search killers'):t('搜索中英文名称或效果','Search by name or effect');
  search.setAttribute('aria-label',search.placeholder);
  clear.hidden=kind==='killer';
  const perkMode=kind==='perk';
  const hasEffects=kind!=='killer';
  const levels=[...new Set(choices.map(c=>c.grade).filter(Boolean))];
  const weight=g=>g==='—'?999:g.startsWith('T')?Number(g.slice(1))||100:'SABCD'.indexOf(g);
  levels.sort((a,b)=>weight(a)-weight(b));
  tierFilter.hidden=sortOrder.hidden=levels.length<2;
  sortOrder.value=kind==='killer'&&levels.length>1?'tier':'default';
  sortOrder.querySelector('[value=default]').textContent=kind==='killer'?t('原始顺序','Original order'):t('默认顺序','Default order');
  sortOrder.querySelector('[value=pick]').hidden=!perkMode;
  tierFilter.replaceChildren(new Option(t('全部分级','All tiers'),''),...levels.map(g=>new Option(g==='—'?(perkMode?t('未评级','Unrated'):t('未分组','Ungrouped')):g,g)));
  info.hidden=!hasEffects && !levels.length;
  preview.parentElement.hidden=!hasEffects;
  preview.checked=false;
  effect.hidden=!hasEffects;
  if(perkMode){
    const link=label('a','DBD Toolbox ↗');
    link.href=stats.source;link.target='_blank';link.rel='noopener noreferrer';
    info.querySelector('span').replaceChildren(t('社区对局评级 · 非赛事数据','Community tiers · Public matches')+' · '+stats.period+' ('+stats.updated.slice(0,4)+') · NightLight / ',link);
  }else if(hasEffects){
    info.querySelector('span').textContent=t('悬停查看效果，勾选「点选预览」可先看再选','Hover for effects or enable preview before equipping');
  }else info.querySelector('span').textContent=t('当前赛事的杀手规则分组','Killer rules groups for this tournament');
  function filter(){
    const q=normalize(search.value);
    const matches=choices.filter(c=>(all.checked||!c.reason)&&c.keywords.includes(q)&&(!tierFilter.value||tierFilter.value===c.grade));
    if(sortOrder.value==='tier')matches.sort((a,b)=>weight(a.grade)-weight(b.grade));
    if(sortOrder.value==='pick')matches.sort((a,b)=>(b.metric.pick??-1)-(a.metric.pick??-1));
    effect.hidden=!hasEffects||!matches.length;
    if(!effect.hidden)describe(matches.find(c=>String(c.id)===current)||matches[0]);
    grid.replaceChildren();
    for(const choice of matches){
      const {id,name,reason,other,path,grade}=choice;
      const card=document.createElement('button');
      card.type='button';card.className='perk-card';
      card.setAttribute('aria-pressed',String(current===String(id)));
      card.append(icon(id,path),label('strong',name));
      if(other)card.append(label('small',other));
      if(choice.owner){
        const owner=label('small',choice.owner);
        owner.className='perk-owner';
        card.append(owner);
      }
      if(choice.verify)card.append(label('small',t('需核实','Check rules')));
      if(reason)card.append(label('em',reason));
      if(grade)card.append(badge(grade));
      if(hasEffects){
        card.onpointerenter=e=>{if(e.pointerType==='mouse'&&!preview.checked)describe(choice)};
        card.onfocus=()=>describe(choice);
        card.setAttribute('aria-description',english?choice.metric.en||'':choice.metric.zh||'');
      }
      card.onclick=()=>hasEffects&&preview.checked?describe(choice):choose(String(id));
      grid.append(card);
    }
    count.textContent=String(matches.length);
    if(!matches.length) grid.append(label('p',t('没有匹配项，请调整搜索或显示禁用和冲突项。','No matches. Try including restricted perks.')));
    grid.scrollTop=0;
  }
  dialog.querySelector('h2').textContent=title;
  search.value='';all.checked=false;
  search.oninput=filter;all.onchange=tierFilter.onchange=sortOrder.onchange=filter;
  clear.disabled=current==='';clear.onclick=()=>choose('');
  filter();dialog.showModal();search.focus();
}
dialog.querySelector('[data-close]').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
export function perkSlot(title,initial,row,rows,limit,perks,check){
  const slot=document.createElement('button');
  slot.type='button';slot.className='perk-slot';slot.dataset.kind='perk';
  slot.dataset.label=title;slot.setAttribute('aria-haspopup','dialog');
  const perk=perks.get(initial);
  slot.value=perk?String(initial):'';
  slot.setAttribute('aria-label',title+(perk?' · '+perkName(perk):''));
  slot.append(perk?icon(initial):label('b','＋'),label('span',perk?perkName(perk):title));
  slot.onclick=()=>openPicker(slot,row,rows,limit,perks,check);
  return slot;
}

export function refreshGear(slot,options,value){
  const option=options.find(o=>o[0]===value);
  slot.value=option?String(value):'';
  slot.disabled=!options.length;
  const details=option?.[5];
  slot.title=details?t(details.zh,details.en):'';
  slot.replaceChildren(option?icon(value,option[3]):label('b','＋'),label('span',option?.[1]??slot.dataset.label));
  slot.setAttribute('aria-label',slot.dataset.label+(option?' · '+option[1]:''));
}
export function gearSlot(kind,title,initial,row,onChange){
  const slot=document.createElement('button');
  slot.type='button';slot.className='perk-slot';slot.dataset.kind=kind;slot.dataset.label=title;
  slot.setAttribute('aria-haspopup','dialog');
  refreshGear(slot,row.options[kind],initial);
  slot.onclick=()=>{
    const choices=row.options[kind].map(([id,name,ban,path,original,details])=>{
      const used=row.fields.some(s=>s!==slot&&s.dataset.kind===kind&&s.value===String(id));
      const canonical=details?.current||original;
      const other=!english && canonical!==name ? canonical : '';
      const keywords=normalize([name,canonical,original,translations.offerings[original],details?.name,details?.alias,details?.zh,details?.en].join(' '));
      return {id,name,path,other,keywords,gear:true,metric:details||{zh:'暂无效果说明',en:'Description unavailable'},reason:ban?t('禁用','Banned'):used?t('已装备','Equipped'):''};
    });
    showChoices(row.title+' · '+title,slot.value,choices,value=>{
      const changed=slot.value!==value;
      refreshGear(slot,row.options[kind],value===''?undefined:Number(value));
      dialog.close();
      if(changed)onChange(slot);
    },kind);
  };
  return slot;
}
export function showKiller(button,profile,portraits){
  const killers=profile.KillerOverride;
  const tier=k=>tierLabels(profile,k).join(' + ');
  const current=killers[button.value];
  button.replaceChildren(icon(null,portraits[current.Name]),label('span',(current.IsDisabled?'× ':'')+killerName(current.Name)),label('b','⌄'));
  if(tier(current))button.lastChild.before(badge(tier(current)));
  button.onclick=()=>{
    const grouped=killers.some(k=>tier(k));
    const choices=killers.map((k,id)=>({
      id,grade:tier(k)||(grouped?'—':''),name:english?k.Name:translations.killers[k.Name]||k.Name,other:english?'':k.Name,
      keywords:normalize([translations.killers[k.Name],k.Name].join(' ')),path:portraits[k.Name],
      reason:k.IsDisabled?t('禁用','Banned'):''
    }));
    showChoices(t('选择杀手','Choose Killer'),button.value,choices,value=>{
      dialog.close();
      if(value!==button.value){button.value=value;button.dispatchEvent(new Event('change'))}
    },'killer');
  };
}
