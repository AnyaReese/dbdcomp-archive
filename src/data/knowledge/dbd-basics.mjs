import { normalize } from './player-teams.mjs';

const compDefinition = /^(?:(?:what is|what s|what does|define|explain) )?(?:comp(?:etitive)? (?:dbd|dead by daylight)|(?:dbd|dead by daylight) comp(?:etitive)?)(?: mean| explained)?(?: please)?$/;
const compDefinitionZh = /^(?:什么是)?(?:竞技黎明杀机|黎明杀机竞技|杀机竞技|杀机比赛|杀机赛事|竞技杀机|杀机 comp|dbd comp|comp dbd)(?:是什么|是啥|什么意思)?$/;

export function basicDbdAnswer(question) {
  const query = normalize(question);
  const isChinese = /\p{Script=Han}/u.test(question);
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
