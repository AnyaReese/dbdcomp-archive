import rosters from './team-rosters.json' with { type: 'json' };
import {prioritize, stale, stamp} from './freshness.mjs';
import directory from './directory.json' with { type: 'json' };
import knowledge from './vol-18.json' with { type: 'json' };
import players from './player-records.json' with { type: 'json' };

export const normalize = (text) => text.normalize('NFKC').toLowerCase()
  .replace(/(?<=\p{Script=Han})(?=[a-z\d])|(?<=[a-z\d])(?=\p{Script=Han})/gu, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function matches(text, alias) {
  return /\p{Script=Han}/u.test(alias) ? text.includes(alias) : ` ${text} `.includes(` ${alias} `);
}

const records = [
  ...knowledge.playerRecords.map(record => ({ date: knowledge.publishedAt.slice(0, 10), ...record })),
  ...players,
  ...directory.teams.flatMap(({ team, sourceUrl, players, verifiedOn }) => players.map(({ handle, position }) => ({
    handle, team, sourceUrl, sourceTitle: 'DBD Comp · ' + team,
    event: ['DBD Comp roster snapshot', position].filter(Boolean).join(' · '),
    date: verifiedOn || directory.collectedOn, verifiedOn,
  }))),
].sort((a, b) => b.date.localeCompare(a.date));

const contexts = [
  [/树海|友谊赛|tree ?sea|chinese streamers|scrim/i, /Treesea/],
  [/线下赛|\b(?:dbd)?lan\b/i, /DBDLAN/],
  [/世界杯|world cup/i, /World Cup|世界杯/],
  [/\bahl\b|万圣/i, /AHL/],
  [/\bcotf\b/i, /COTF/],
];

function rosterIntent(question,query){
  const byPlayer = /哪(?:个|支|一支|些)?(?:战)?队(?!员)|什么(?:队|战队)|效力|所属(?:队伍|战队)|which teams?|what teams?|play(?:s|ed)? for|team (?:does|did|is|was)/i.test(question);
  const byTeam = /阵容|名单|有哪些人|有谁$|都有谁$|都有哪几个人|(?:哪些|哪几位|所有|全部|谁是|有几名|有几个)(?:队员|成员)|(?:队员|成员)(?:都有谁|有哪些|是谁|名单|都有哪|有谁)|(?:队员|成员)(?:呢|现在|目前)?$|\b(?:rosters?|current players|players now|line ?ups?|who (?:plays? for|played for|is on|was on|represented)|members)\b/i.test(query);
  return {byPlayer,byTeam,rosterQuery:byTeam && (!byPlayer || /who play/i.test(query))};
}

export function playerTeams(question) {
  const query = normalize(question);
  const {byPlayer,byTeam,rosterQuery}=rosterIntent(question,query);
  // Only short-circuit for roster requests, not play analysis or compound questions.
  if (/打了什么|打得|战绩|怎么评价|表现如何|比分|为什么|啥意思|都是啥|what did .* play\b(?! for)|how did .* perform|what does|what do .* mean/i.test(query)) return null;
  if (!byPlayer && !byTeam) return null;
  const context = contexts.find(([pattern]) => pattern.test(query))?.[1];
  const volume = query.match(/(?:vol(?:ume)? |第\s*)(\d+)/)?.[1];
  const year = query.match(/\b20\d{2}\b/)?.[0];
  const teams = knowledge.teams.filter(t => [t.name, ...t.aliases].some(n => matches(query, normalize(n))));
  const names = new Set(records.filter(r => [r.handle, ...(r.aliases ?? [])]
    .some(n => matches(query, normalize(n)))).map(r => normalize(r.handle)));
  const selected = records.filter(r => {
    if (year && !r.date.startsWith(year)) return false;
    if (/season x\b|s10\b|第十赛季/.test(query) && !r.event.includes('Season X')) return false;
    if (volume && (r.sourceTitle ?? 'DBDCOMP Vol. 18') !== 'DBDCOMP Vol. ' + volume) return false;
    if (context && !context.test(r.event)) return false;
    if (rosterQuery) {
      if (!context && /(?:vs |对阵|against |决赛|finals?\b)/i.test(query)) return false;
      return (teams.some(t=>t.name===r.team) || matches(query, normalize(r.team))) && !r.note?.includes('缺席');
    }
    return names.has(normalize(r.handle));
  });
  if (rosterQuery && !context && !volume && !year && !/season x|s10|历史|history/.test(query)) {
    // A snapshot for one club must not hide other clubs in the same question.
    const chosen=[];
    for(const name of new Set(selected.map(r=>r.team))){
      const group=prioritize(selected.filter(r=>r.team===name));
      const snapshots=group.filter(r=>r.event.startsWith('DBD Comp roster snapshot'));
      const fresh=snapshots.filter(r=>!stale(stamp(r)));
      chosen.push(...(fresh.length?fresh:snapshots.includes(group[0])?snapshots:group));
    }
    return prioritize(chosen).map(toRecord);
  }
  return prioritize(selected).map(toRecord);
}

// Recent appearances are evidence of participation, not contracts or full rosters.
export function currentRosterAnswer(question, now=Date.now()){
  const q=normalize(question);
  if(/历史|曾经|之前|以前|当时|过去|上赛季|决赛|对阵|报名|代表过|加入|转会|\b(?:history|former|previous|was|did|played|represented|joined|vs|against|finals?|season|20\d\d|vol|volume)\b|第\s*\d+期/.test(q)
    ||contexts.some(([pattern])=>pattern.test(q)))return;
  const explicit=/现在|当前|目前|现役|如今|最新|\b(?:currently|current|now|today|latest)\b/.test(q);
  const rows=playerTeams(question)?.filter(r=>!r.absent&&!r.role);
  if(!rows)return;
  const zh=/\p{Script=Han}/u.test(question);
  const byPlayer=!rosterIntent(question,q).rosterQuery;
  const key=byPlayer?'handle':'team',other=byPlayer?'team':'handle';
  const listed=new Map();
  if(byPlayer){
    for(const team of rosters){
      for(const handle of team.players){
        if([handle,...(team.aliases?.[handle]??[])].some(n=>matches(q,normalize(n))))listed.set(handle,team);
      }
    }
  }
  const names=new Map(rows.map(r=>[normalize(r[key]),r[key]]));
  for(const handle of listed.keys())names.set(normalize(handle),handle);
  const labels=[...names.values()];
  if(!byPlayer){
    for(const t of knowledge.teams){
      if(!labels.includes(t.name)&&[t.name,...t.aliases].some(n=>matches(q,normalize(n))))labels.push(t.name);
    }
  }
  if(!byPlayer)for(const team of rosters)if(labels.includes(team.team))listed.set(team.team,team);
  if(!labels.length||(!explicit&&!listed.size))return;
  const position=name=>{
    const aliases=byPlayer?[]:knowledge.teams.find(t=>t.name===name)?.aliases??[];
    return Math.min(...[name,...aliases].map(n=>(' '+q+' ').indexOf(' '+normalize(n)+' ')).filter(i=>i>=0));
  };
  labels.sort((a,b)=>position(a)-position(b));
  const sources=[];
  let unverified=false;
  const lines=labels.map(label=>{
    const roster=listed.get(label);
    if(roster){
      const {team,players,verifiedOn,editedOn,url,captain,substitute}=roster;
      const outdated=stale(verifiedOn,now);
      unverified ||= outdated;
      let ref=sources.findIndex(s=>s.url===url)+1;
      if(!ref)ref=sources.push({title:team+' · Discord #team-information',url,date:editedOn});
      const role=name=>name===captain?(zh?'（队长）':' (captain)'):name===substitute?(zh?'（替补）':' (sub)'):'';
      const text=byPlayer?label+' · '+team+role(label):team+' · '+players.map(n=>n+role(n)).join(zh?'、':', ');
      const status=outdated?(zh?'历史快照，待复核':'Historical snapshot, needs review'):(zh?'队伍公布名单':'Team listing');
      return text+'\n\n'+status+' · '+(zh?'核对日期 ':'checked ')+verifiedOn+' ['+ref+']';
    }
    unverified=true;
    const group=rows.filter(r=>r[key]===label);
    if(!group.length)return label+' · '+(zh?'暂无可核实的队员记录':'No verified player records');
    const date=stamp(group[0]);
    const recent=group.filter(r=>stamp(r)===date);
    const names=[...new Set(recent.map(r=>r[other]))];
    const refs=new Set();
    for(const r of recent){
      let index=sources.findIndex(s=>s.url===r.source.url&&s.date===date);
      if(index<0)index=sources.push({...r.source,date})-1;
      refs.add('['+(index+1)+']');
    }
    return (listed.size?(zh?'仅有历史记录 · ':'Historical record only · '):'')+label+' · '+names.join(zh?'、':', ')+' ('+date+') '+[...refs].join('');
  });
  const note=byPlayer
    ?(zh?'现役归属尚未核实。以下是最近收录的队伍记录。':'Current affiliation is unverified. Latest recorded team information follows.')
    :(zh?'以下是各队最近一次记录中提到的选手，无法确认完整现役名单。':'These players appear in the latest records for each team. Full current rosters are unverified.');
  return {answer:(listed.size?lines:[note,...lines]).join('\n\n'),sources,kind:'archive',unverified};
}

function toRecord({ verifiedOn, handle, team, event, match, date, role, section, sourceUrl, sourceTitle, note }) {
  return {
    handle, team, event, match, date, verifiedOn, stale: stale(verifiedOn || date), role, absent: note?.includes('缺席') || undefined,
    source: {
      title: sourceTitle ?? 'DBDCOMP Vol. 18',
      section: knowledge.sections.find(({ id }) => id === section)?.en,
      url: sourceUrl ?? knowledge.sourceUrl,
    },
  };
}

// Resolve only a complete handle. Leave event-specific and compound questions to retrieval.
export function playerQuestion(question) {
  const q=normalize(question);
  const identity=q.match(/^(?:(?:who|what)(?: the (?:hell|fuck)| tf)? (?:is|was|s)|whos|whats|wtf (?:is|was|s)|tell me about|introduce) (.+)$|^(.+?)\s*是谁$|^谁是\s*(.+)$/);
  const rating=q.match(/^(?:is|was) (.+?) (?:really |that |a )?(?:bad|good|strong|weak|washed|terrible)(?: player| at dbd)?$|^how (?:good|bad) (?:is|was) (.+)$|^(.+?)\s*(?:厉害吗|强吗|菜吗|很菜吗|是不是很菜|水平怎么样|打得怎么样)$|^怎么评价\s*(.+)$/);
  const name=(identity||rating)?.slice(1).find(Boolean)?.trim();
  if(!name)return;
  const hits=records.filter(r=>[r.handle,...(r.aliases??[])].some(n=>normalize(n)===name)&&!r.note?.includes('缺席'));
  if(new Set(hits.map(r=>normalize(r.handle))).size!==1)return;
  return {record:hits.find(r=>r.highlight)??prioritize(hits)[0],rating:!!rating};
}

const handles=new Map();
for(const {handle,aliases=[]} of records){
  for(const name of [handle,...aliases]){
    const key=normalize(name);
    if(key.length>=2)handles.set(key,handle);
  }
}

export function mentionedPlayers(question){
  const q=normalize(question);
  const found=new Set([...handles].filter(([alias])=>matches(q,alias)).map(([,handle])=>handle));
  // Informal English may omit the apostrophe. An exact ID always wins.
  if(!found.size)for(const token of q.split(' ').slice(0,-1)){
    const stem=token.slice(0,-1);
    if(token.endsWith('s')&&handles.has(stem))found.add(handles.get(stem));
  }
  return [...found];
}
