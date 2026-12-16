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
    date: directory.collectedOn, verifiedOn,
  }))),
].sort((a, b) => b.date.localeCompare(a.date));

const contexts = [
  [/树海|友谊赛|tree ?sea|chinese streamers|scrim/i, /Treesea/],
  [/线下赛|\b(?:dbd)?lan\b/i, /DBDLAN/],
  [/世界杯|world cup/i, /World Cup|世界杯/],
  [/\bahl\b|万圣/i, /AHL/],
  [/\bcotf\b/i, /COTF/],
];

export function playerTeams(question) {
  const query = normalize(question);
  const byPlayer = /哪(?:个|支|一支|些)?(?:战)?队(?!员)|什么(?:队|战队)|效力|所属(?:队伍|战队)|which teams?|what teams?|play(?:s|ed)? for|team (?:does|did|is|was)/i.test(question);
  const byTeam = /阵容|名单|有哪些人|(?:哪些|哪几位|所有|全部|谁是|有几名|有几个)(?:队员|成员)|(?:队员|成员)(?:都有谁|有哪些|是谁|名单|都有哪|有谁)|(?:队员|成员)$|\b(?:rosters?|line ?ups?|who (?:plays? for|played for|is on|was on|represented)|members)\b/i.test(query);
  // Only short-circuit for roster requests, not play analysis or compound questions.
  if (/打了什么|打得|战绩|怎么评价|表现如何|比分|为什么|啥意思|都是啥|what did .* play\b(?! for)|how did .* perform|what does|what do .* mean/i.test(query)) return null;
  if (!byPlayer && !byTeam) return null;
  const context = contexts.find(([pattern]) => pattern.test(query))?.[1];
  const volume = query.match(/(?:vol(?:ume)? |第\s*)(\d+)/)?.[1];
  const year = query.match(/\b20\d{2}\b/)?.[0];
  const team = knowledge.teams.find(t => [t.name, ...t.aliases].some(n => matches(query, normalize(n))));
  const names = new Set(records.filter(r => [r.handle, ...(r.aliases ?? [])]
    .some(n => matches(query, normalize(n)))).map(r => normalize(r.handle)));
  const rosterQuery = byTeam && (!byPlayer || /who play/i.test(query));
  const selected = records.filter(r => {
    if (year && !r.date.startsWith(year)) return false;
    if (/season x\b|s10\b|第十赛季/.test(query) && !r.event.includes('Season X')) return false;
    if (volume && (r.sourceTitle ?? 'DBDCOMP Vol. 18') !== 'DBDCOMP Vol. ' + volume) return false;
    if (context && !context.test(r.event)) return false;
    if (rosterQuery) {
      if (!context && /(?:vs |对阵|against |决赛|finals?\b)/i.test(query)) return false;
      return (team?.name === r.team || matches(query, normalize(r.team))) && !r.note?.includes('缺席');
    }
    return names.has(normalize(r.handle));
  });
  if (rosterQuery && !context && !volume && !year && !/season x|s10|历史|history/.test(query)) {
    const snapshots = selected.filter(r => r.event.startsWith('DBD Comp roster snapshot'));
    const fresh = snapshots.filter(r=>!stale(stamp(r)));
    if (fresh.length) return fresh.map(toRecord);
    if (snapshots.length && selected.every(r=>stale(stamp(r))) && prioritize(selected)[0].event.startsWith('DBD Comp roster snapshot')) return snapshots.map(toRecord);
  }
  return prioritize(selected).map(toRecord);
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
