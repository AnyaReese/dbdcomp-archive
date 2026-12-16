import notesZh from '../data/balance-notes-zh.json';
import stats from '../data/perk-ratings.json';
import zh from '../data/balance-zh.json';
import {perkName,perkOwner} from './perk-picker.mjs';
const en=document.documentElement.lang==='en';
const t=(cn,us)=>en?us:cn;
const modal=document.getElementById('restriction-detail');
const search=document.getElementById('ban-search');
const list=document.getElementById('ban-list');
const element=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
modal.querySelector('button').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};

export function renderNotes(global,specific){
  const box=document.getElementById('notes');
  const original=[global,specific].filter(Boolean).join('\n\n').trim();
  box.hidden=!original;
  const translate=text=>text?.trim().split('\n').map(line=>notesZh[line.trim()]??line).join('\n');
  const cross=/^Cross-Ping Balancing:/i;
  const extra=cross.test(global)&&cross.test(specific)
    ?'上述对局中，此杀手另有以下调整\n'+translate(specific.replace(cross,''))
    :translate(specific);
  box.querySelector('p').textContent=en?original:[translate(global),extra].filter(Boolean).join('\n\n');
  box.querySelector('details').hidden=en;
  box.querySelector('pre').textContent=original;
}
function image(id){
  const img=new Image();
  img.src=import.meta.env.BASE_URL.replace(/\/?$/,'/')+'balance-data/perks/'+id+'.webp';
  img.alt='';img.loading='lazy';
  return img;
}
function openDetail(group,title){
  modal.querySelector('h2').textContent=title;
  const body=modal.querySelector('div');
  body.replaceChildren();
  if(group.length>1)body.append(element('p',t('这些技能不能同时携带。单个技能是否可用，请查看单项禁用列表。','These perks cannot be equipped together. Check individual bans for each perk.')));
  for(const perk of group){
    const entry=element('article'),copy=element('div');
    const effect=stats.perks[perk.name];
    copy.append(element('strong',perkName(perk)),element('small',[en?'':perk.name,perkOwner(perk)].filter(Boolean).join(' · ')),element('p',t(effect?.zh,effect?.en)));
    entry.append(image(perk.id),copy);body.append(entry);
  }
  modal.showModal();
  modal.scrollTop=0;
}
export function renderBans(rows,perks){
  list.replaceChildren();
  search.value='';
  const groups=[];
  for(const [side,row] of rows.slice(0,2).entries()){
    const role=side?t('逃生者','Survivors'):t('杀手','Killer');
    const bans=row.options.perk.filter(o=>o[2]).map(o=>[o[0]]).sort(([a],[b])=>perkName(perks.get(a)).localeCompare(perkName(perks.get(b)),en?'en':'zh'));
    for(const [combo,items] of [row.rules.combos,bans].entries()){
      const title=role+' · '+(combo?t('单项禁用','Individual bans'):t('禁用组合','Banned combinations'));
      const section=element('details'),head=element('summary'),grid=element('div');
      grid.className=combo?'ban-grid':'ban-grid combos';
      section.open=!!items.length;
      section.append(head,grid);
      list.append(section);
      const cards=items.map(ids=>{
        const group=ids.map(id=>perks.get(id));
        const button=element('button');
        button.type='button';button.setAttribute('aria-haspopup','dialog');
        const terms=[];
        for(const perk of group){
          if(button.childElementCount)button.append(element('b','+'));
          const chip=element('span');
          chip.append(image(perk.id),element('span',perkName(perk)));button.append(chip);
          terms.push(perk.name,perk.character,perkOwner(perk),zh.perks[perk.name]?.zh,zh.perks[perk.name]?.alias);
        }
        button.onclick=()=>openDetail(group,title);
        grid.append(button);
        return {button,terms:terms.join(' ').toLowerCase()};
      });
      groups.push({section,head,title,cards});
    }
  }
  function filter(){
    const q=search.value.trim().toLowerCase();
    let total=0;
    for(const {section,head,title,cards} of groups){
      let count=0;
      for(const {button,terms} of cards){
        button.hidden=!terms.includes(q);
        if(!button.hidden)count++;
      }
      section.hidden=!!q&&!count;
      if(q)section.open=true;
      head.textContent=title+' · '+count;
      total+=count;
    }
    document.getElementById('ban-empty').hidden=total!==0;
  }
  search.oninput=filter;
  filter();
}
