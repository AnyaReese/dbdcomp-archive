import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import zh from '../src/data/balance-zh.json' with {type:'json'};
import catalog from '../public/balance-data/catalog.json' with {type:'json'};
const source='https://dbdtoolbox.wiki/perk-ranking/';
async function load(url,file){
  if(file)return readFile(file,'utf8');
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error(url+' '+response.status);
  return response.text();
}
const [, ,htmlFile,cnFile,enFile]=process.argv;
const html=await load(source,htmlFile);
const cn=JSON.parse(await load('https://dbdwiki.com/data/dbd/perks.site.json',cnFile)).perks;
const en=Object.values(JSON.parse(await load('https://dbd.tricky.lol/api/perks',enFile)));
const key=s=>s.normalize('NFKD').toLowerCase().replaceAll('&#39;',"'").replaceAll('&amp;','&').replaceAll('&','and').replace(/[^a-z0-9]/g,'');
const period=html.match(/NightLight<\/a> \(([^)]+)\)/)?.[1];
const updated=html.match(/updated (\d{4}-\d\d-\d\d)/)?.[1];
assert(period && updated);
const ratings=new Map();
let tier,side;
for(const m of html.matchAll(/<h2>(Survivor|Killer) perk ranking|<h3>Tier ([SABCD]) |<a href="\/perks\/[^"]+">([^<]+)<\/a> <span class="muted">[^<]*?used in ([\d.]+)% of games, (\d+) games/g)){
  if(m[1])side=m[1].toLowerCase();
  else if(m[2])tier=m[2];
  else {
    assert(side && tier && +m[5]>=100 && +m[4]<=100);
    ratings.set(side+key(m[3]),{tier,pick:+m[4],games:+m[5]});
  }
}
assert.equal(ratings.size,[...html.matchAll(/(\d+) perks ranked/g)].reduce((sum,m)=>sum+Number(m[1]),0));
assert(ratings.size>0);
const summaries={'Boil Over':'While carried, you struggle more strongly, hide nearby hook auras and gain wiggle progress when the Killer drops from a height.',
'Sloppy Butcher':'Basic attacks inflict Hemorrhage and Mangled, making it harder to heal.',
'Windows of Opportunity':'Reveals nearby windows and boosts vault speed. Vaulting a window triggers a cooldown.'};
const perks={};
for(const p of catalog.perks){
  const loc=zh.perks[p.name],role=p.survivorPerk?'survivor':'killer';
  const keys=[p.name,loc.alias].filter(Boolean).map(key);
  const rating=keys.map(k=>ratings.get(role+k)).find(Boolean);
  const english=en.find(e=>e.role===role && keys.includes(key(e.name)));
  const chinese=cn.find(c=>c.side===role && c.title===loc.zh);
  assert(english && chinese,p.name);
  const description=summaries[p.name] ?? english.description
    .replace(/\{Tunable\.([^}]+)\}/g,(_,k)=>english.tunables[k.split('.').at(-1).toLowerCase()].at(-1))
    .replace(/\{(?:Keyword|Input)\.([^}]+)\}/g,(_,k)=>k.replace(/([a-z])([A-Z])/g,'$1 $2'))
    .replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  perks[p.name]={...rating,zh:chinese.description.join(' '),en:description};
}
const count=Object.values(perks).filter(p=>p.tier).length;
assert.equal(count,ratings.size, [...ratings.keys()].filter(k=>!catalog.perks.some(p=>[p.name,zh.perks[p.name].alias].some(n=>n && (p.survivorPerk?'survivor':'killer')+key(n)===k))).join(','));
await writeFile(new URL('../src/data/perk-ratings.json',import.meta.url),JSON.stringify({source,period,updated,perks},null,2)+'\n');
console.log(count,'rated perks',period,updated);
