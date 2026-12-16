import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import catalog from '../public/balance-data/catalog.json' with {type:'json'};

async function load(url,file){
  if(file)return JSON.parse(await readFile(file,'utf8'));
  const res=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error(url+' '+res.status);
  return res.json();
}
const sources=['https://dbdwiki.com/data/dbd/killer-addons.site.json','https://dbdwiki.com/data/dbd/survivor-items.site.json','https://dbd.tricky.lol/api/addons','https://dbd.tricky.lol/api/items'];
const [killers,survivors,addons,items]=await Promise.all(sources.map((url,i)=>load(url,process.argv[i+2])));
const normalize=s=>s?.normalize('NFKD').replaceAll('α','a').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={
  'Tuned Carburetor':'Tuned Carburettor','Chili':'Chilli','Award-winning Chili':'Award-winning Chilli',
  "Redhead's Pinky Finger":"Redhead's Pinkie Finger",'Vermillion Webcap':'Vermilion Webcap',
  'Plant 43 Vine':'Plant 43 Vines',"Traveler's Hat":"Traveller's Hat",'Sylpth Feather':'Sylph Feather',
  'Anti-Haemorrhagic Syringe':'Anti-Exhaustion Syringe'
};
const enAliases={
  'Blond Hair':'Blonde Hair','Jewellery':'Jewelry','Jewellery Box':'Jewelry Box',
  'Mouldy Electrode':'Moldy Electrode','Grisly Chains':'Grisly Chain','Rusted Chains':'Rusted Chain',
  'Carburettor Tuning Guide':'Carburetor Tuning Guide','Rules Set No.2':'Rule Set No.2',
  'Sulphuric Acid Vial':'Sulfuric Acid Vial','Haematite Seal':'Hematite Seal','Honey Locust Thorn':'Honey Locust Thorns',
  'Misty Day, Remains of Judgement':'Misty Day, Remains of Judgment','Rust-Coloured Egg':'Rust-colored Egg',
  'Adi Valente Issue 1':'Adi Valente #1','Randomised Strobes':'Randomized Strobes','Foreign Plant Fibres':'Foreign Plant Fibers',
  'Moulted Skin':'Molted Skin','Theatre Binoculars':'Theater Binoculars',"Queen's Sceptre":"Queen's Scepter",
  'Magnetised Manacles':'Magnetized Manacles'
};
function text(s){
  return s.replace(/<br\s*\/?>|<li>/gi,' ').replace(/<[^>]+>/g,'').replaceAll('&nbsp;',' ').replaceAll('&amp;','&')
    .replace(/([.!?])(?=[A-Z])/g,'$1 ').replace(/\s+/g,' ').trim();
}
const result={};
const groups={...catalog.powers,items:catalog.items,addons:Object.values(catalog.addons).flat()};
for(const [owner,list] of Object.entries(groups)){
  const killer=Object.hasOwn(catalog.powers,owner);
  const cn=killer?killers.modules.find(m=>normalize(m.owner_en)===normalize(owner)).addons:survivors.modules.flatMap(m=>m[owner]);
  const en=Object.values(owner==='items'?items:addons).filter(x=>x.role===(killer?'killer':'survivor'));
  const matches=name=>en.filter(y=>[name,enAliases[name],aliases[name]].filter(Boolean).some(n=>normalize(n)===normalize(y.name)));
  // Establish the power from unambiguous records before resolving shared names.
  const parents=new Set();
  if(killer)for(const {Name} of list){
    const hits=matches(Name);
    if(hits.length===1 && hits[0].parents.length===1)parents.add(hits[0].parents[0]);
  }
  if(killer)assert.equal(parents.size,1,owner+' '+[...parents]);
  const group=result[owner]={};
  for(const {Name} of list){
    if(Name==='Firecracker'){
      group[Name]={name:'鞭炮',zh:'使用后在原地爆炸，发出巨响和强光，可致盲附近的角色。只能使用一次。',en:'Detonates where dropped, creating a loud noise and a flash that can blind nearby players. Single use.'};
      continue;
    }
    const known=cn.filter(c=>[Name,aliases[Name]].filter(Boolean).some(n=>normalize(c.source.name_en)===normalize(n)));
    const english=matches(Name).filter(x=>!killer||x.parents.some(p=>parents.has(p)));
    assert(known.length===1 && english.length===1,owner+' '+Name+' '+known.length+'/'+english.length);
    const c=known[0];
    const zh=(c.description_compact?.length?c.description_compact:c.description).join(' ').replace(/^法手动/,'无法手动').replace(/^赎另一名/,'救赎另一名');
    const entry={name:c.title,zh,en:text(english[0].description)};
    if(Name==='Anti-Haemorrhagic Syringe'){
      entry.current='Anti-Exhaustion Syringe';
      entry.alias='止血注射器 止血针 抗出血注射器';
    }
    assert(entry.name && entry.zh && entry.en,Name);
    group[Name]=entry;
  }
}
await writeFile(new URL('../src/data/balance-gear.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(Object.values(result).flatMap(Object.values).length+' bilingual entries');
