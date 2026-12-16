// Fixed public feed only. Neither the query nor visitor headers go to Steam.
const feed='https://store.steampowered.com/feeds/news/app/381210/?l=english';
export const newsUrl='https://store.steampowered.com/news/app/381210/';
export function wantsNews(question){
  return /\b(?:patch(?:es| notes)?|hotfix|bugfix|balance update|developer update|steam news)\b|补丁|平衡更新|开发者日志|版本更新/i.test(question)
    || /latest|recent|newest|最新|最近|近期/i.test(question)&&/\b(?:news|updates?|announcements?|events?)\b|新闻|公告|游戏活动|游戏更新/i.test(question);
}

export async function announcements(){
  const response=await fetch(feed,{redirect:'error',signal:AbortSignal.timeout(3500),cf:{cacheEverything:true,cacheTtl:300}});
  if(!response.ok)throw Error('Feed unavailable');
  const xml=await response.text();
  const items=[];
  for(const [,item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){
    const url=item.match(/<link><!\[CDATA\[(https:\/\/store\.steampowered\.com\/news\/app\/381210\/view\/\d+)\]\]><\/link>/)?.[1];
    const time=Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]);
    const title=clean(item.match(/<title>(.*?)<\/title>/)?.[1]).slice(0,150);
    const contents=clean(item.match(/<description>([\s\S]*?)<\/description>/)?.[1]);
    if(url&&title&&contents&&Number.isFinite(time))items.push({url,title,contents,time});
  }
  if(!items.length)throw Error('No official announcements');
  const recent=items.sort((a,b)=>b.time-a.time).slice(0,6);
  const sources=recent.map(({title,url,time})=>({title,url,date:new Date(time).toISOString().slice(0,10)}));
  const text=recent.map((n,i)=>`[${i+1}] ${sources[i].date} · ${n.title}\n${n.contents.slice(0,i===0?4000:1050)}`).join('\n\n');
  return {sources,text,checkedAt:new Date().toISOString()};
}

function clean(raw=''){
  return raw.replaceAll('&lt;','<').replaceAll('&gt;','>').replace(/<[^>]*>/g,' ')
    .replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'").replace(/\s+/g,' ').trim();
}
