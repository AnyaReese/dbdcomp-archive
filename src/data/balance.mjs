const comboKey = ids => ids.map(Number).sort((a,b)=>a-b).join(',');
const ids = list => new Set(list.map(Number));
export function rulesFor(profile,k,role){
  const tiers=(role==='Killer'?k.BalanceTiers:k.SurvivorBalanceTiers).map(i=>profile.Tiers[i]);
  const banned=ids(tiers.flatMap(t=>t[role+'IndvPerkBans']));
  const combos=new Set(tiers.flatMap(t=>t[role+'ComboPerkBans']).map(comboKey));
  for(const id of k[role+'WhitelistedPerks']) banned.delete(Number(id));
  for(const c of k[role+'WhitelistedComboPerks']) combos.delete(comboKey(c));
  for(const id of k[role+'IndvPerkBans']) banned.add(Number(id));
  for(const c of k[role+'ComboPerkBans']) combos.add(comboKey(c));
  return {banned, combos:[...combos].map(c=>c.split(',').map(Number)), offerings:ids(k[role+'Offerings'])};
}

export function optionsFor(data,k,role,rules,item){
  const killer=role==='Killer';
  const type=data.items.find(x=>x.id===item)?.Type;
  const allowed=ids(k.AddonWhitelist[type]?.Addons??[]);
  const addons=killer?data.powers[k.Name]:(data.addons[type]??[]);
  return {
    perk:data.perks.filter(x=>x.survivorPerk===!killer).map(x=>[x.id,x.name,rules.banned.has(x.id)]),
    item:killer?[]:data.items.map(x=>[x.id,x.Name,!ids(k.ItemWhitelist).has(x.id),x.icon]),
    addon:addons.map(a=>[killer?a.globalID:a.id,a.Name,killer?
      ids(k.AddonTiersBanned).has(a.Rarity)||ids(k.IndividualAddonBans).has(a.globalID)||k.IndividualAddonBans.includes(a.Name)
      :!allowed.has(a.id),a.icon]),
    offering:data.offerings[role].map(x=>[x.id,x.name,!rules.offerings.has(x.id),x.icon])
  };
}

export function conflicts(builds,limit){
  const issues=[], repeats=new Map();
  for(const [index,{slots,rules,options}] of builds.entries()){
    const seen=new Set(), perks=new Set();
    for(const [kind,values] of Object.entries(slots)){
      for(const id of values){
        const option=options[kind].find(o=>o[0]===id);
        if(!option || option[2]) issues.push([index,'ban',[option?.[1]??String(id)]]);
        const key=kind+id;
        if(seen.has(key)) issues.push([index,'duplicate',[option?.[1]??String(id)]]);
        seen.add(key);
        if(kind==='perk') perks.add(id);
      }
    }
    const name=id=>options.perk.find(o=>o[0]===id)?.[1]??String(id);
    for(const combo of rules.combos) if(combo.length && combo.every(x=>perks.has(x))) issues.push([index,'combo',combo.map(name)]);
    if(index>0) for(const id of perks){
      const count=(repeats.get(id)??0)+1;
      repeats.set(id,count);
      if(count>limit) issues.push([index,'team',[name(id)]]);
    }
  }
  return issues;
}

// Rulesets can apply different groups to the two sides of the same match.
export function tierLabels(profile,killer,survivor=false){
  const ids=survivor?killer.SurvivorBalanceTiers:killer.BalanceTiers;
  return ids.map(id=>profile.Tiers[id].Name)
    .filter(name=>!['General','Universal'].includes(name))
    .map(name=>name.replace(/^(?:Tier )?(\d+(?:\.\d+)?)$/,'T$1'));
}

// Chapter release dates from https://deadbydaylight.com/game/chapters/
const releases = new Map([
  ['The Judgment','2026-08-25'], ['Aurora Stardotter','2026-08-25'],
  ['The Terrifier','2026-11-24'], ['Sienna Shaw','2026-11-24']
]);
export function newerThanRules(perk,version){
  const date=releases.get(perk.character);
  return !!date && date>new Date(version*1000).toISOString().slice(0,10);
}
