import {understand} from './intent.mjs';
import {stale} from '../src/data/knowledge/freshness.mjs';
import results from '../src/data/knowledge/matches.json' with { type: 'json' };
import knowledge from '../src/data/knowledge/vol-18.json' with { type: 'json' };
import directory from '../src/data/knowledge/directory.json' with { type: 'json' };
import reference from '../src/data/knowledge/reference.json' with { type: 'json' };
import archive from './issue.generated.json' with { type: 'json' };
import { matches, normalize, playerQuestion } from '../src/data/knowledge/player-teams.mjs';
export { playerTeams } from '../src/data/knowledge/player-teams.mjs';

const concepts = [
  ...knowledge.glossary.map(({ zh, en, aliases }) => [zh, en, ...aliases]),
  ...knowledge.teams.map(({ name, aliases }) => [name, ...aliases]),
  ...reference.killers.map(({ name, aliases }) => [name, name.replace(/^The /, ''), ...aliases]),
  ['树海', 'treesea', 'tree sea'], ['友谊赛', 'friendly', 'scrim'],
  ['大师赛', 'master series', 'masters'], ['世界杯', 'world cup'],
  ['决赛', 'final', 'finals'], ['胜者组', 'upper bracket', 'winners bracket'],
  ['转会', '加入', '加盟', 'join', 'joined', 'transfer', 'signed'],
  ['阵容', 'roster', 'lineup'], ['缺席', '没来', 'miss', 'absent'],
  ['dbdlan', 'lan', '线下赛'], ['knightlight', 'kl'], ['boletar', 'ward'],
].map(group => group.map(normalize));

const normalizedDocs = archive.documents.map(doc => normalize(doc.text));
const ignored = new Set('what which the when who did why was are for and in a of play played on against to at from is with does do how can you team vs teams were win won vol volume dbd where'.split(' '));

function playerEvidence(record) {
  return archive.documents.find((d,id)=>d.index===record.block && archive.metadata[d.slug].url===record.sourceUrl
    && matches(normalizedDocs[id],normalize(record.handle)));
}

export function playerAnswer(question) {
  const hit=playerQuestion(question);
  if(!hit)return;
  const {record:r,rating}=hit;
  const zh=/\p{Script=Han}/u.test(question);
  const doc=playerEvidence(r);
  const recordDate=r.verifiedOn||r.date;
  const intro=zh?
    `${r.handle} 是《黎明杀机》竞技选手。${recordDate} 的资料将其列在 ${r.team} 名下。`:
    `${r.handle} is a competitive Dead by Daylight player. A record dated ${recordDate} lists ${r.handle} with ${r.team}.`;
  const national=r.role==='national' && (zh
    ? `${r.handle} 是《黎明杀机》竞技选手。${recordDate} 的简报将其列入 ${r.event} 的${r.team==='United States'?'美国':r.team}队阵容。`
    : `${r.handle} is a competitive Dead by Daylight player. The ${recordDate} report lists ${r.handle} on the ${r.team} roster for ${r.event}.`);
  const example=doc && r.highlight?.[zh?'zh':'en'];
  const caveat=rating?(zh?'仅凭这些记录无法判断选手的整体水平。':'That evidence alone can’t establish the player’s overall skill.'):'';
  const source=doc?sourceFor(doc.index,doc.slug):{title:r.sourceTitle??'DBDCOMP Vol. 18',url:r.sourceUrl??knowledge.sourceUrl,date:recordDate};
  const identity=example&&!rating?(zh?`${r.handle} 是《黎明杀机》竞技选手。`:`${r.handle} is a competitive Dead by Daylight player.`):national||intro;
  if(!zh&&r.sourceTitle)source.title=r.sourceTitle;
  return {kind:'archive',answer:[rating&&example?example:identity,!rating&&example,caveat].filter(Boolean).join(zh?'':' '),sources:[source]};
}

// Give the model passages from different issues before spending the remaining
// context budget on more mentions from the same issue.
export function playerContext(question,plan,first){
  if(plan.players.length!==1 || !['performance','other'].includes(plan.intent))return first;
  const handle=plan.players[0],key=normalize(handle);
  const english=!/\p{Script=Han}/u.test(question);
  const volume=normalize(question).match(/(?:\bvol(?:ume)?\s*|第\s*)(\d+)/)?.[1];
  const groups=new Map();
  for(const [id,doc] of archive.documents.entries()){
    const meta=archive.metadata[doc.slug];
    if(volume&&String(meta.volume)!==volume)continue;
    if(!matches(normalizedDocs[id],key)&&!matches(normalize(doc.en||''),key))continue;
    const text=english&&doc.en?doc.en:doc.text;
    const offset=text.toLowerCase().indexOf(handle.toLowerCase());
    if(offset<0)continue;
    const start=text.length<=850?0:Math.max(0,offset-210);
    const snippet=(start?'…':'')+text.slice(start,start+850)+(text.length>start+850?'…':'');
    if(!groups.has(doc.slug))groups.set(doc.slug,[]);
    const group=groups.get(doc.slug);
    const item={doc,snippet};
    if(first?.slug===doc.slug&&first.index===doc.index)group.unshift(item);
    else group.push(item);
  }
  if(!groups.size)return plan.intent==='performance'?undefined:first;
  const queues=[...groups.values()].sort(([a],[b])=>Number(b.doc.slug===first?.slug)-Number(a.doc.slug===first?.slug));
  const sources=[],parts=[],seen=new Set(),encoder=new TextEncoder();
  let remaining=11000,lead;
  while(queues.some(q=>q.length)){
    for(const queue of queues){
      const entry=queue.shift();
      if(!entry||seen.has(entry.snippet))continue;
      const {doc,snippet}=entry;
      const source=sourceFor(doc.index,doc.slug);
      const meta=archive.metadata[doc.slug];
      if(english&&meta.volume)source.title='DBDCOMP Vol. '+meta.volume;
      const part=`[${sources.length+1}] ${source.title} (${source.date})\n${snippet}`;
      const size=encoder.encode(part).length+2;
      if(size>remaining)continue;
      lead??=doc;
      remaining-=size;
      seen.add(snippet);
      sources.push(source);
      parts.push(part);
    }
  }
  return {...lead,handle,sources,text:parts.join('\n\n')};
}

export function retrieve(question,plan=understand(question)) {
  const english=!/\p{Script=Han}/u.test(question);
  const localize=doc=>english&&doc?.en?{...doc,text:doc.en}:doc;
  const hit=playerQuestion(question);
  if(hit)return localize(playerEvidence(hit.record));
  const query = normalize(question);
  const volume = query.match(/(?:vol(?:ume)? |第\s*)(\d+)/)?.[1];
  if (/谁赢|胜者是谁|冠军|比分|who won|score|winner|result|谁夺冠/.test(query) && !/小世界杯|mini world cup/.test(query)) {
    const result = results.find(r => (!volume || String(archive.metadata[r.slug].volume) === volume)
      && r.aliases.some(a => matches(query, normalize(a))));
    if (result) {
      const doc = archive.documents.find(d => d.slug === result.slug && d.index === result.block);
      if (doc) return { ...doc, text: result.event + ' · ' + result.teams.join(' vs ') +
        ' · Winner: ' + result.winner + ' ' + result.score + '\n' + localize(doc).text };
    }
  }
  const requested = concepts.filter(group => group.some(alias => matches(query, alias)));
  const tokens = new Set(query.match(/[a-z][a-z0-9]+/g));
  const scores = new Map();
  function add(id, points) {
    const doc = archive.documents[id];
    if (volume && String(archive.metadata[doc.slug].volume) !== volume) return;
    scores.set(id, (scores.get(id) ?? 0) + points);
  }
  for (const token of tokens) {
    if (ignored.has(token) || requested.some(group => group.includes(token))) continue;
    if(english&&token.length>=4&&Object.hasOwn(archive.englishPostings,token)){
      for(const id of archive.englishPostings[token])add(id,1);
    }
    if (!Object.hasOwn(archive.postings, token)) continue;
    for (const id of archive.postings[token]) add(id, 3);
  }
  const chinese = [...query.matchAll(/(?=(\p{Script=Han}{2}))/gu)].map(m => m[1])
    .filter(pair => !/什么|哪个|哪些|怎么|为什么|了吗|是谁|多少|时候|比赛|队伍|有没有/.test(pair));
  for (const [id, doc] of archive.documents.entries()) {
    if (!requested.length && !chinese.length) break;
    const normalized = normalizedDocs[id];
    for (const group of requested) {
      if (group.some(alias => matches(normalized, alias))) add(id, 3);
    }
    const overlap = new Set(chinese.filter(pair => doc.text.includes(pair))).size;
    if (overlap) add(id, Math.min(overlap, 3));
  }
  for (const [id, score] of scores) {
    const doc = archive.documents[id];
    if (score < 3) continue;
    const player=plan.players.some(name=>matches(normalizedDocs[id],normalize(name)));
    if(player)add(id,2);
    if(!plan.players.length||player){
      const focus={
        performance:/高光|连空|牵制|砸板|发挥|表现|击杀|几挂|\d+[ks]\d+f?/i,
        organizer:/主办|运营|组织者|举办/,
        affiliation:/转会|加入|名单|阵容|外援/,
        identity:/选手介绍|队员介绍|成员|名单/,
        result:/比分|获胜|夺冠|\d+[:比-]\d+/
      }[plan.intent];
      if(focus?.test(doc.text))add(id,4);
    }
    if (/加入|转会|join|signed/.test(query) && /公告|宣布/.test(doc.text)) add(id, 2);
  }
  if(!volume && /现在|当前|现役|目前|最新|如今|近期|\b(?:currently|current|now|latest|today|rosters?)\b|阵容|效力|所属/.test(query)){
    for(const [id,score] of scores) if(stale(archive.metadata[archive.documents[id].slug].date)) scores.set(id,score*0.35);
  }
  const best = [...scores].sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] < 3 && !volume) return;
  return { ...localize(archive.documents[best[0]]), score: best[1] };
}

export function sourceFor(index, slug = 'vol-18') {
  const section = slug === 'vol-18' && knowledge.sections.find(({ blockRange: [start, end] }) => start <= index && index < end);
  const { title, url, date } = archive.metadata[slug];
  return { title, section: section?.en, url, date, block: index };
}

export function schedule(question) {
  if (!/赛程|几点|什么时候|scheduled|schedule|when|what time/i.test(question)) return;
  const query = normalize(question);
  const fixtures = directory.organisations.flatMap(org => (org.fixtures ?? []).map(f => ({ ...f, org })));
  if (/第\s*\d+\s*期|\bvol|加入|转会|join|signed|who won|什么时候.*了/.test(query)) return;
  const terms = query.split(' ').filter(t => t.length >= 2 && !ignored.has(t) &&
    fixtures.some(x => matches(normalize(x.title + ' ' + x.org.name), t)));
  if (!terms.length) return;
  const hits = fixtures.filter(f => !stale(f.org.verifiedOn || directory.collectedOn) && Date.parse(f.utc) > Date.now() &&
    terms.every(t => matches(normalize(f.title + ' ' + f.org.name), t)));
  if (!hits.length) return;
  return {
    kind: 'archive',
    answer: hits.map(f => '- ' + f.utc.slice(0, 16).replace('T', ' ') + ' UTC · ' + f.title).join('\n'),
    sources: [...new Set(hits.map(f => f.org))].map(org => ({ title: org.name + ' · ' + directory.collectedOn, url: org.url })),
  };
}
