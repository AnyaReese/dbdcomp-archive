import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {authors,picks} from '../src/data/creator-picks.ts';
const excluded=new Set([
  'BV1G9SNzLEdy','BV1imUhzHEuF','BV1PzUxzpEd1','BV1wyU5zJESk',
  'BV1tLSczREMr','BV1h9aW6KEkb','BV1jLDJBrESt','1271634787217440790','1258964805555847177']);
const get=url=>execFileSync('curl',['-fsS','--max-time','10',url],{maxBuffer:5000000});
function api(path){
  const {code,data}=JSON.parse(get('https://api.bilibili.com/'+path));
  if(code!==0||!data)throw Error('Bilibili '+code);
  return data;
}
// Public competition videos only. Keep ambiguous commentary for manual review.
export function match(video,author,now){
  const {bvid,title,owner,duration,pubdate,videos,pic}=video;
  if(!/^BV[a-zA-Z0-9]{10}$/.test(bvid)||excluded.has(bvid)||String(owner?.mid)!==authors[author].uid||
    !Number.isInteger(pubdate)||pubdate<now-30*86400||pubdate>now||
    !Number.isInteger(duration)||duration<60||!Number.isInteger(videos)||videos<1||videos>100||
    video.state!==0||video.rights?.pay||!/^(?:https?:)\/\/i\d+\.hdslb\.com\/bfs\/[\w/.-]+$/.test(pic))return;
  if(String(owner.mid)==='3546631626558260'&&!/整活|娱乐|剪辑|同人|假如|模拟|二创|广告/.test(title)){
    const reaction=title.match(/^DBDCOMP的欧美选手都是怎么看赛事小报的[（(](\d{1,3})[）)]$/i);
    if(reaction)return {author,topic:3,id:bvid,zh:title,en:'European and North American players react to the DBDCOMP brief · Part '+reaction[1]};
    if(/^杀机赛事DBDL万圣赛季.*赛程、规则与队伍情况$/u.test(title))
      return {author,topic:0,id:bvid,zh:title,en:'DBDL All Hallows · Schedule, rules and teams'};
  }
  if(String(owner.mid)==='3546631626558260'&&/^【大师课系列】.{2,100}$/u.test(title)&&!/整活|娱乐|剪辑|同人|假如|模拟/.test(title)){
    const en=/人员配置.*BP原理/i.test(title)?'Tournament prep and the logic behind team lineups, bans and picks':
      /BP|禁选/i.test(title)?'Bans and picks':/地图/.test(title)?'Map strategy':
      /人队|逃生者/.test(title)?'Survivor strategy':/屠夫|杀手/.test(title)?'Killer strategy':'Competitive DBD';
    const day=new Date((pubdate+28800)*1000).toISOString().slice(0,10);
    return {author,topic:0,id:bvid,zh:title.replace(/^【大师课系列】/,'大师课 · '),en:'Masterclass · '+en+(en.length<30?' · '+day:'')};
  }
  if(duration<600)return;
  const parts=title.match(/^【(DBDR|DBDL|Arcadia|AshenTrials|COTF|AHL|RDL)([\d 年第季赛万圣春夏秋冬常规后胜败者组总上下半强轮复活小淘汰]*决赛)】\s*([\w .-]{1,35})\s*(?:🆚|\bvs\.?\s+)\s*([\w .-]{1,35})\s*【BO([3579])[^】]*】\s*$/iu);
  if(!parts||/剪辑|整活|同人|娱乐|手书|假如|模拟|精彩|混剪/.test(title))return;
  const [,league,stage,a,b,bo]=parts;
  const teams=a.trim()+' vs '+b.trim();
  const round=(stage.includes('败者')?'lower bracket ':stage.includes('胜者')?'upper bracket ':'')+(stage.includes('半决赛')?'semifinal':'final');
  return {author,topic:2,id:bvid,zh:league+stage+' · '+teams,en:league+' '+round+' · '+teams+' (BO'+bo+')'};
}
async function sync(){
  const file='src/data/community-auto.json',dates='src/data/guide-dates.json',covers='src/data/guide-covers.json';
  const read=f=>JSON.parse(readFileSync(f));
  const entries=read(file),days=read(dates),images=read(covers);
  const known=new Set([...picks.map(p=>p.id),...excluded]);
  let count=0;
  const candidates=new Set(process.argv.slice(2));
  for(const {uid,name,collaborator} of authors){
    if(collaborator!==undefined)continue;
    try{
      const {items}=api('x/polymer/web-dynamic/v1/feed/space?host_mid='+uid);
      if(!items?.length)throw Error('Empty feed');
      for(const item of items.slice(0,15)){
        const id=item.modules?.module_dynamic?.major?.archive?.bvid;
        if(id)candidates.add(id);
      }
    }catch(e){console.warn('::warning::'+name+' '+e.message.slice(0,90))}
  }
  const recent=read('src/data/issues.json').sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,2);
  for(const id of JSON.stringify(recent).match(/BV[a-zA-Z0-9]{10}/g)||[])candidates.add(id);
  for(const id of [...candidates].filter(id=>/^BV[a-zA-Z0-9]{10}$/.test(id)&&!known.has(id)).slice(0,25)){
    if(count>=8)break;
    try{
      const v=api('x/web-interface/view?bvid='+id);
      const author=authors.findIndex(a=>a.uid===String(v.owner?.mid));
      if(author<0||authors[author].collaborator!==undefined)continue;
      const entry=match(v,author,Date.now()/1000);
      if(!entry||entry.id!==id)continue;
      const img=get(v.pic.replace(/^http:/,'https:')+'@640w.webp');
      if(img.toString('ascii',0,4)!=='RIFF'||img.toString('ascii',8,12)!=='WEBP')throw Error('Invalid cover');
      mkdirSync('public/images/guides',{recursive:true});
      writeFileSync('public/images/guides/'+id+'.webp',img);
      entries.push(entry);days[id]=v.pubdate;images[id]={seconds:v.duration,parts:v.videos};
      known.add(id);count++;console.log(id,entry.en);
    }catch(e){console.warn('::warning::'+id+' '+e.message.slice(0,90))}
  }
  if(count)for(const [path,value] of [[file,entries],[dates,days],[covers,images]])writeFileSync(path,JSON.stringify(value,null,2)+'\n');
  console.log('New community videos:',count);
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await sync();
