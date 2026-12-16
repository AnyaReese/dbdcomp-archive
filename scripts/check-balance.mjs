import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newerThanRules,rulesFor,optionsFor,conflicts} from '../src/data/balance.mjs';
const read=file=>JSON.parse(readFileSync(new URL('../public/balance-data/'+file,import.meta.url)));
const data=read('catalog.json');
const notes=JSON.parse(readFileSync(new URL('../src/data/balance-notes-zh.json',import.meta.url)));
const zh=JSON.parse(readFileSync(new URL('../src/data/balance-zh.json',import.meta.url)));
for(const perk of data.perks)assert(zh.perks[perk.name]?.owner,perk.name);
const witness=data.perks.find(p=>p.name==='Celestial Witness');
assert(newerThanRules(witness,Date.parse('2026-06-23')/1000));
assert(!newerThanRules(witness,Date.parse('2026-08-25')/1000));
let count=0;
for(const info of data.profiles){
  const profile=read(info.file);
  for(const killer of profile.KillerOverride){
    for(const text of [profile.GlobalNotes,killer.KillerNotes]){
      for(const line of (text||'').split('\n'))if(line.trim())assert(notes[line.trim()],line);
    }
    assert(killer.Map.every(id=>data.maps.some(m=>m.ID===Number(id))));
    for(const role of ['Killer','Survivor']){
      const rules=rulesFor(profile,killer,role);
      const options=optionsFor(data,killer,role,rules);
      assert(options.perk.length);
      for(const [id,,ban] of options.perk){
        assert.equal(conflicts([{slots:{perk:[id]},rules,options}],1).length,Number(ban));
      }
      count++;
    }
  }
}
const p=read(data.profiles.find(x=>x.id===0).file);
const k=p.KillerOverride.find(k=>k.Name==='The Trapper');
const rules=rulesFor(p,k,'Survivor');
assert(rules.banned.has(0));
const row=(...perk)=>({slots:{perk},rules,options:optionsFor(data,k,'Survivor',rules)});
assert(conflicts([row(36,78)],1).some(x=>x[1]==='combo'));
assert(conflicts([row(),row(36),row(36)],1).some(x=>x[1]==='team'));
assert(conflicts([row(36,36)],1).some(x=>x[1]==='duplicate'));
const billy=p.KillerOverride.find(x=>x.Name==='The Hillbilly');
const opts=optionsFor(data,billy,'Survivor',rulesFor(p,billy,'Survivor'),5);
assert.equal(opts.item.find(o=>o[0]===5)[2],false);
assert.equal(opts.addon.find(o=>o[0]===1)[2],false);
assert.equal(opts.addon.find(o=>o[0]===0)[2],true);
console.log(count+' role profiles checked');
for(const item of Object.values(data.offerings).flat()) assert(zh.offerings[item.name], 'Missing offering name: '+item.name);
for(const k of Object.keys(data.powers))assert(zh.killers[k],k);
for(const p of data.perks){
  assert(zh.perks[p.name]?.zh,p.name);
  const icon=readFileSync(new URL('../public/balance-data/perks/'+p.id+'.webp',import.meta.url));
  assert.equal(icon.toString('ascii',8,12),'WEBP',p.name);
}
console.log(Object.keys(data.powers).length+' killers, '+data.perks.length+' localized perks with icons');
const portraits=Object.keys(data.powers).map(name=>data.portraits[name]);
const gear=[data.powers,data.addons,data.items,data.offerings].flatMap(group=>Object.values(group).flat());
for(const path of new Set([...portraits,...gear.map(entry=>entry.icon)])){
  assert(path?.startsWith('gear/'), 'Missing portrait or equipment icon');
  const icon=readFileSync(new URL('../public/balance-data/'+path,import.meta.url));
  assert.equal(icon.toString('ascii',8,12),'WEBP',path);
}
console.log(portraits.length+' portraits and '+gear.length+' equipment entries checked');
const ratings=JSON.parse(readFileSync(new URL('../src/data/perk-ratings.json',import.meta.url)));
const maps=JSON.parse(readFileSync(new URL('../src/data/balance-maps.json',import.meta.url)));
const {tierLabels}=await import('../src/data/balance.mjs');
assert.deepEqual(tierLabels(p,billy),['T1']);
const activeMaps=new Set();
for(const info of data.profiles){
  const profile=read(info.file);
  for(const killer of profile.KillerOverride){
    for(const side of [true,false])assert(tierLabels(profile,killer,side).every(Boolean));
    for(const id of killer.Map)activeMaps.add(Number(id));
  }
}
for(const map of data.maps){
  const entry=maps[map.Name];
  assert(entry?.zh,map.Name);

  assert(entry.image && entry.url,map.Name);
  const image=readFileSync(new URL('../public/balance-data/'+entry.image,import.meta.url));
  assert.equal(image.toString('ascii',1,4),'PNG',map.Name);
}
for(const {name} of data.perks){
  const record=ratings.perks[name];
  assert(record?.zh && record.en,name);
  if(record.tier)assert(/^[SABCD]$/.test(record.tier)&&record.games>=100&&record.pick>=0&&record.pick<=100,name);
}
console.log(activeMaps.size+' tournament map variants, '+Object.values(ratings.perks).filter(r=>r.tier).length+' rated perks');
const descriptions=JSON.parse(readFileSync(new URL('../src/data/balance-gear.json',import.meta.url)));
const gearGroups={...data.powers,items:data.items,addons:Object.values(data.addons).flat()};
for(const [owner,list] of Object.entries(gearGroups)){
  for(const {Name} of list){
    const record=descriptions[owner]?.[Name];
    assert(record?.name && record.zh && record.en,owner+' / '+Name);
    assert(!/[{}<>]|undefined/.test(record.zh+record.en),Name);
  }
}
assert.notEqual(descriptions['The Nurse']['Pocket Watch'].zh,descriptions['The Dark Lord']['Pocket Watch'].zh);
console.log(Object.values(gearGroups).flat().length+' items and add-ons with bilingual effects');
const offerings=JSON.parse(readFileSync(new URL('../src/data/offering-effects.json',import.meta.url)));
for(const {name} of Object.values(data.offerings).flat()){
  assert(offerings[name]?.zh && offerings[name]?.en,name);
}
console.log(Object.keys(offerings).length+' bilingual offering descriptions');
