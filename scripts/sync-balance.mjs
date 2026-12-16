import {createHash} from 'node:crypto';
import {mkdir, writeFile, rename, readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import zh from '../src/data/balance-zh.json' with {type:'json'};
const base = 'https://balancedbydaylight.com/';
const dir = new URL('../public/balance-data/',import.meta.url);
const get = async path => {
  const url = new URL(path,base);
  assert.equal(url.origin, new URL(base).origin);
  const res = await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!res.ok) throw Error(path+' '+res.status);
  return res.json();
};
const [index, perks, maps, powers, items, offerings, killers] = await Promise.all(
  ['Balancings','Perks/dbdperks','NewMaps','NewAddons','Items','Offerings','Killers'].map(n=>get(n+'.json'))
);
// Refuse to publish an incomplete or mismatched catalog.
for(const item of Object.values(offerings).flat()) assert(zh.offerings[item.name], 'Missing offering name: '+item.name);
for (const power of powers) assert(zh.killers[power.Name], 'Missing killer name: '+power.Name);
for (const perk of perks) assert(zh.perks[perk.name]?.zh, 'Missing perk name: '+perk.name);
const select = (list, keys) => list.map(x=>Object.fromEntries(keys.map(k=>[k,x[k]])));
const images=new Map();
function asset(path){
  const url=new URL(path,base);
  assert(url.origin===new URL(base).origin && url.pathname.endsWith('.webp'));
  const file='gear/'+createHash('sha256').update(url.href).digest('hex').slice(0,20)+'.webp';
  images.set(file,url);
  return file;
}
function gear(list,keys){
  return select(list,keys).map((row,i)=>({...row,icon:asset(list[i].addonIcon??list[i].icon)}));
}
const catalog = {
  portraits:Object.fromEntries(killers.map(k=>[k.Name,asset(k.Portrait)])),
  perks: select(perks,['id','name','survivorPerk','character']),
  maps: select(maps,['ID','Name']),
  powers: Object.fromEntries(powers.map(p=>[p.Name,gear(p.Addons,['Name','globalID','Rarity'])])),
  items: gear(items.Items,['id','Name','Type']),
  addons: Object.fromEntries(items.ItemTypes.map(t=>[t.Name,gear(t.Addons,['id','Name'])])),
  offerings: Object.fromEntries(Object.entries(offerings).map(([k,v])=>[k,gear(v,['id','name'])])),
  profiles:[]
};
const files=[];
for(const id of [0,3,1,85,76,92,94,72,133,38,84]){
  const source=index.find(r=>r.ID===id);
  assert(source?.Type==='Automated');
  const data=await get(source.Path);
  assert(data.KillerOverride.length && data.Tiers.length && data.MaxPerkRepetition>0 && Number(data.Version)>0);
  for(const k of data.KillerOverride){
    assert(catalog.powers[k.Name],k.Name);
    for(const i of [...k.BalanceTiers,...k.SurvivorBalanceTiers]) assert(data.Tiers[i]);
  }
  const file=id+'-'+data.Version+'.json';
  catalog.profiles.push({id,name:data.Name,version:data.Version,source:base+source.Path,file});
  files.push([file,data]);
}
await mkdir(dir,{recursive:true});
await mkdir(new URL('perks/',dir),{recursive:true});
await mkdir(new URL('gear/',dir),{recursive:true});
const queue=[...images], missing=[];
await Promise.all(Array.from({length:6},async()=>{
  while(queue.length){
    const [path,url]=queue.pop(), file=new URL(path,dir);
    const valid=b=>b?.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP';
    if(valid(await readFile(file).catch(()=>null)))continue;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
        const image=Buffer.from(await response.arrayBuffer());
        assert(response.ok && valid(image));
        await writeFile(file,image);
        break;
      }catch{if(attempt===2)missing.push(url.pathname)}
    }
  }
}));
assert(!missing.length,missing.join(', '));
let prior=[];
try {prior=JSON.parse(await readFile(new URL('catalog.json',dir),'utf8')).perks}
catch(error){if(error.code!=='ENOENT')throw error}
for (const perk of perks) {
  assert(Number.isSafeInteger(perk.id));
  const file = new URL('perks/'+perk.id+'.webp',dir);
  if(prior.some(x=>x.id===perk.id && x.name===perk.name)){
    const old=await readFile(file).catch(()=>null);
    if(old?.toString('ascii',8,12)==='WEBP')continue;
  }
  const url=new URL(perk.icon,base);
  assert(url.origin===new URL(base).origin && url.pathname.startsWith('/public/Perks/'));
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
  const image=Buffer.from(await response.arrayBuffer());
  assert(response.ok && image.toString('ascii',8,12)==='WEBP',perk.name);
  await writeFile(file,image);
}
for(const [file,data] of [...files,['catalog.json',catalog]]){
  await writeFile(new URL(file+'.tmp',dir),JSON.stringify(data));
  await rename(new URL(file+'.tmp',dir),new URL(file,dir));
}
console.log(catalog.profiles.length+' profiles, '+perks.length+' perks');
