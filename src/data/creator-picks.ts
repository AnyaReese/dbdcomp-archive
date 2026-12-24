import automatic from './community-auto.json' with {type:'json'};
export const authors = [
  {name:'深海藻球', uid:'18794056'},
  {name:'kakanon-o', uid:'3493119649647095'},
  {name:'冬不拉和狗', uid:'8746295'},
  {name:'奥奥猫与拖把狗', uid:'3546631626558260'},
  {name:'离枯Starry × 奥奥猫与拖把狗', uid:'29553970', collaborator:3},
];
export const topics = [['教学','Guides'],['分析复盘','Analysis'],['比赛录像','Matches'],['选手与队伍','Players & teams'],['社区分享','Community']];
// Curate competitive coverage. Exclude fictional player scenarios, fan edits and private-life posts.
const entries: [number, number, string, string, string][] = [
  [3,4,'BV1G9SNzLEdy','三分钟杂谈 · 可那些没有商业价值的故事呢','Three-minute talk · What about the stories that don’t sell?'],
  [3,0,'BV1EGJ96YEp6','DBDL 万圣赛季 · 赛程、规则与参赛队伍','DBDL All Hallows · Schedule, rules and teams'],
  [3,3,'BV1axud6PE5j','欧美选手怎么看 DBDCOMP 赛事小报 · 第 1 期','European and North American players react to the DBDCOMP brief · Part 1'],
  [3,4,'BV1imUhzHEuF','三分钟杂谈 · DBD 比赛像一集十分钟的动作剧情片','Three-minute talk · A DBD match as a ten-minute action drama'],
  [3,4,'BV1PzUxzpEd1','三分钟杂谈 · 如何免费拿到世界冠军的签名','Three-minute talk · How to get a world champion’s autograph for free'],
  [3,3,'BV1tLSczREMr','三分钟杂谈 · 长官聊 Zaka','Three-minute talk · The Commander on Zaka'],
  [3,4,'BV1wyU5zJESk','三分钟杂谈 · 草台班子，是对弱者的恩赐，对强者的肯定','Three-minute talk · How an improvised setup can benefit both sides'],
  [4,0,'BV1cj5467E6F','杀机联赛入坑指南大全','A beginner’s guide to competitive Dead by Daylight'],
  [0,0,'BV1Tg1LzQEM3','Zaka 屠夫教学 · 钉子头、鬼武士、凛妹迎战 Sinners','Zaka teaches Cenobite, Oni and Spirit against Sinners'],
  [1,1,'1274958005319761924','COTF 第 14 赛季季后赛数据分析','COTF Season 14 playoff statistics'],
  [2,3,'BV1ZGQABaEts','DBDCOMP 选手的 50 个冷知识 · 上篇','50 facts about competitive players · Part 1'],
  [1,2,'BV1SdCXzoE9y','DBDL 2026 万圣赛季决赛 · Elysium vs Praxis','DBDL All Hallows 2026 final · Elysium vs Praxis'],
  [0,1,'BV1WvCozZEjq','Zaka 复盘 Wispy 的枯萎连胜如何终结','Zaka reviews the end of Wispy’s Blight streak'],
  [1,1,'1216987199630737429','算分笔记与 DBDL 第 11 赛季比赛录像汇总','Scoring notes and DBDL Season 11 VODs'],
  [0,3,'1258329163252629525','DBDL 2026 万圣赛季队伍一览','DBDL All Hallows 2026 team guide'],
  [2,3,'BV1jyRBBuE9g','DBDCOMP 选手的 50 个冷知识 · 下篇','50 facts about competitive players · Part 2'],
  [0,0,'BV1JKxw6MEQh','Zaka 的「灵机一动」教学','Zaka’s “灵机一动” tutorial'],
  [1,1,'BV1kHCxzKExU','ivn 聊西班牙队训练','ivn on practice with Team Spain'],
  [0,2,'BV14CC9zREJA','Arcadia 胜者组半决赛 · X9 vs Mercy 双视角','Arcadia upper semifinal · X9 vs Mercy from two perspectives'],
  [1,2,'BV1WAyczKEwq','Arcadia 胜者组半决赛 · Invictus vs Praxis','Arcadia upper semifinal · Invictus vs Praxis'],
  [0,1,'BV1Dm17zAEVm','Zaka 分析 Momo 的枯萎连胜中断','Zaka breaks down the end of Momo’s Blight streak'],
  [1,4,'1259360032735100936','黎明杀机赛事视频指路 · 2026 年 10 月','Where to watch competitive DBD · October 2026'],
  [0,3,'1255334630474645540','Knightlight 相关的冷知识','Knightlight trivia'],
  [1,3,'1188091338264936449','Xeno 与 Zaka 日常及赛事存档 · 2026 年 3–4 月','Xeno and Zaka on and off the field · March–April 2026'],
  [0,4,'1238491323501117464','DBDL LAN 选手签名存档','Player autographs from DBDL LAN'],
];
export const picks = [...automatic,...entries.map(([author, topic, id, zh, en]) => {
  return {author,topic,id,zh,en};
})].map(({author,topic,id,zh,en})=>{
  const video = id.startsWith('BV');
  return {author, topic, id, zh, en, video, url:'https://www.bilibili.com/'+(video?'video/':'opus/')+id};
});
