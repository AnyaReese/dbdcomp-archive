import knowledge from './vol-18.json' with { type: 'json' };
import { matches, normalize } from './player-teams.mjs';

const compDefinition = /^(?:(?:what is|what s|what does|define|explain) )?(?:comp(?:etitive)? (?:dbd|dead by daylight)|(?:dbd|dead by daylight) comp(?:etitive)?)(?: mean| explained)?(?: please)?$/;
const compDefinitionZh = /^(?:什么是)?(?:竞技黎明杀机|黎明杀机竞技|杀机竞技|杀机比赛|杀机赛事|竞技杀机|杀机 comp|dbd comp|comp dbd)(?:是什么|是啥|什么意思)?$/;

export function basicDbdAnswer(question) {
  const query = normalize(question);
  const isChinese = /\p{Script=Han}/u.test(question);
  const has = term => matches(query,term);
  const asksTerms = /是啥|都是啥|是什么|什么意思|啥意思|全称|缩写|what (?:is|are|does|do)|stand for|mean\b/.test(query);
  const terms = [];
  if (asksTerms) {
    for (const team of knowledge.teams) {
      const alias=team.aliases.find(a=>/^[A-Z0-9]{2,5}$/.test(a)&&has(normalize(a)));
      if(alias && alias!==team.name)terms.push(alias+' = '+team.name);
    }
    if(has('bp'))terms.push(isChinese?'BP = Ban/Pick（禁选），指赛前禁用和选择的环节':'BP = bans and picks, the pre-match selection process');
  }
  const source={title:'DBDCOMP Vol. 18',section:'COTF Season 14',url:knowledge.sourceUrl};
  // Vol. 18 blocks 35–36. The linked VOD description confirms ELY completed the Wraith killer half.
  const matchQuery=has('xeno') && (has('asc')||has('ascent')) &&
    /打了什么|前两局|战绩|成绩|(?:什么|啥|哪个|哪位|哪些|哪两[个位种]?)(?:杀手|屠夫|屠)|what did xeno play|first two games|(?:what|which) killers?/.test(query) &&
    !/\b(?:vol(?:ume)? (?!18\b)|20\d\d|s(?!14\b)\d+)|第\s*(?!18\b)\d+\s*期/.test(query);
  if(matchQuery){
    const result=isChinese
      ? '按 COTF 第 14 赛季半决赛的 BP 顺序推断，Xeno 第一局用的是地狱修士（钉子头），成绩 3s1f。第二局用的是幽灵（叮当），成绩 5s4f。\n\nVol. 18 按顺序列出了这两位杀手和 Xeno 的两局成绩。录像简介也确认，Elysium 打完幽灵这一局的杀手方后弃赛。'
      : 'The draft order suggests Xeno played The Cenobite (3s1f) first and The Wraith (5s4f) second against Ascent in the COTF Season 14 semifinal. Vol. 18 lists the draft and results in that order. The VOD description confirms Elysium forfeited after its Wraith Killer half.';
    const vod={title:isChinese?'Ascent 对 Elysium · 录像简介':'Ascent vs Elysium · VOD description',url:'https://www.bilibili.com/video/BV1RPsc6dEmi/'};
    return {kind:'archive',answer:[result,terms.join(isChinese?'。':'. ')].filter(Boolean).join('\n\n'),sources:[source,vod]};
  }
  if(terms.length && !/打了|比赛结果|赢|战绩|比分|为什么|\b(?:who|when|why|score|won|played)\b/.test(query)
    && /^(?:asc|ely|bp|和|与|及|又是啥|都是啥|是啥|是什么|什么意思|啥意思|全称|缩写|what|is|are|does|do|stand|for|mean|and| )+$/.test(query)){
    return {kind:'archive',answer:terms.join(isChinese?'。':'. '),sources:[source]};
  }
  if (/^(?:what is cross ping|跨区延迟平衡是什么|cross ping 是什么|什么是跨区延迟平衡)$/.test(query)) {
    return {
      kind: 'general',
      answer: isChinese
        ? '跨区延迟平衡（Cross-Ping）是赛事为减少双方网络延迟差异而设的额外规则。例如，本站收录的 DBDLeague 第 11 赛季规则规定，在指定跨区对局中，幽灵不能携带「爆发」。具体适用赛区和技能限制请查看「赛事平衡」里的赛事备注。'
        : 'Cross-ping rules compensate for differences in network latency between regions. For example, the archived DBDLeague Season 11 rules ban Eruption on Wraith in certain cross-region matches. Check Tournament balance for the regions and perks covered by each event.',
      sources: [{title: 'DBDLeague · Season 11', url: 'https://balancedbydaylight.com/BalancingPresets/Autobalance/DBDL.json'}]
    };
  }
  if (!compDefinition.test(query) && !compDefinitionZh.test(query)) return null;
  return {
    kind: 'general',
    answer: isChinese
      ? 'Comp DBD 就是《黎明杀机》的竞技比赛。常见赛制是两队各派四名逃生者，对阵对方的一名杀手，再比较双方表现。赛事可能按逃生人数、挂钩阶段等指标计分，也常限制可用的地图、技能和配件。具体以该赛事规则为准。'
      : 'Comp DBD means competitive Dead by Daylight. In a common team format, each side sends four Survivors against the other side’s Killer, and the organizer compares how both sides did. Scoring can use things like escapes and hook stages, and tournaments often restrict maps, perks or add-ons. Each tournament sets its own rules.',
    sources: [{
      title: isChinese ? '《黎明杀机》官方社区杯规则' : 'Dead by Daylight Community Cup rules',
      url: 'https://cdn.battlefy.com/dead-by-daylight-community-cups/official-rules.pdf',
    }],
  };
}

export function needsArchiveEvidence(question) {
  return /\b(?:vol|rosters?|lineups?|schedule|standings|transfer(?:red|s)?|\d{4})\b|\b(?:who won|what was the score|when (?:is|was) the match|(?:which|what) team (?:is|was|did|does))\b|第\s*\d+\s*期|阵容|赛程|比分|战绩|谁赢|冠军是谁|转会|在哪(?:个|支)?(?:战)?队/u.test(normalize(question));
}

export function isGeneralDbdQuestion(question) {
  const query = normalize(question);
  const explanation = /\b(?:what (?:is|s|are|does|do)|how (?:does|do|to)|explain|define|meaning|difference|why (?:do|does)|beginner|tips)\b|什么是|是啥|什么意思|是什么|怎么|如何|为什么|区别|入门/u;
  const dbdTopic = /\b(?:dbd|dead by daylight|killer|survivors?|perks?|add ons?|hooks?|hook stages?|gens?|generators?|pallets?|looping|tunneling|tunnelling|slugging|camping|picks and bans|bo[357])\b|黎明杀机|屠夫|逃生者|人皇|板窗|修机|挂钩|放血|守尸|隧道|翻窗|杀机|排位/u;
  return explanation.test(query) && dbdTopic.test(query);
}
