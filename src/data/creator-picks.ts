export const authors = [
  {name:'深海藻球', uid:'18794056'},
  {name:'kakanon-o', uid:'3493119649647095'},
  {name:'冬不拉和狗', uid:'8746295'},
];
export const topics = [['教学','Guides'],['分析复盘','Analysis'],['比赛录像','Matches'],['选手与队伍','Players & teams'],['社区分享','Community']];
const entries: [number, number, string, string, string][] = [
  [0,0,'BV1Tg1LzQEM3','Zaka 屠夫教学 · 钉子头、鬼武士、凛妹迎战 Sinners','Zaka teaches Cenobite, Oni and Spirit against Sinners'],
  [1,1,'1274958005319761924','COTF 第 14 赛季季后赛数据分析','COTF Season 14 playoff statistics'],
  [2,3,'BV1ZGQABaEts','DBDCOMP 选手的 50 个冷知识 · 上篇','50 facts about competitive players · Part 1'],
  [1,2,'BV1SdCXzoE9y','DBDL 2026 万圣赛季决赛 · Elysium vs Praxis','DBDL All Hallows 2026 final · Elysium vs Praxis'],
  [0,1,'BV1WvCozZEjq','Zaka 复盘 Wispy 的枯萎连胜如何终结','Zaka reviews the end of Wispy’s Blight streak'],
  [2,4,'BV1h9aW6KEkb','手书 · KL 和 Zaka 的朋友式心理咨询','Fan art video · KL and Zaka talk it out'],
  [1,1,'1216987199630737429','算分笔记与 DBDL 第 11 赛季比赛录像汇总','Scoring notes and DBDL Season 11 VODs'],
  [0,3,'1258329163252629525','DBDL 2026 万圣赛季队伍一览','DBDL All Hallows 2026 team guide'],
  [2,3,'BV1jyRBBuE9g','DBDCOMP 选手的 50 个冷知识 · 下篇','50 facts about competitive players · Part 2'],
  [0,0,'BV1JKxw6MEQh','Zaka 的「灵机一动」教学','Zaka’s “灵机一动” tutorial'],
  [1,1,'BV1kHCxzKExU','ivn 聊西班牙队训练','ivn on practice with Team Spain'],
  [0,2,'BV14CC9zREJA','Arcadia 胜者组半决赛 · X9 vs Mercy 双视角','Arcadia upper semifinal · X9 vs Mercy from two perspectives'],
  [1,2,'BV1WAyczKEwq','Arcadia 胜者组半决赛 · Invictus vs Praxis','Arcadia upper semifinal · Invictus vs Praxis'],
  [0,1,'BV1Dm17zAEVm','Zaka 分析 Momo 的枯萎连胜中断','Zaka breaks down the end of Momo’s Blight streak'],
  [1,4,'1259360032735100936','黎明杀机赛事视频指路 · 2026 年 10 月','Where to watch competitive DBD · October 2026'],
  [2,4,'BV1jLDJBrESt','手书 · Elysium 的 two','Fan art video · Elysium’s two'],
  [0,3,'1255334630474645540','Knightlight 相关的冷知识','Knightlight trivia'],
  [0,3,'1271634787217440790','Zaka 相关的冷知识 · 第三篇','Zaka trivia · Part 3'],
  [2,4,'1258964805555847177','你的下一个 comp 选手，又何必是人类','Does your next comp player have to be human?'],
  [1,3,'1188091338264936449','Xeno 与 Zaka 日常及赛事存档 · 2026 年 3–4 月','Xeno and Zaka on and off the field · March–April 2026'],
  [0,4,'1238491323501117464','DBDL LAN 选手签名存档','Player autographs from DBDL LAN'],
];
export const picks = entries.map(([author, topic, id, zh, en]) => {
  const video = id.startsWith('BV');
  return {author, topic, id, zh, en, video, url:'https://www.bilibili.com/'+(video?'video/':'opus/')+id};
});
