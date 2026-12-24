// Fixed public feed only. Neither the query nor visitor headers go to Steam.
const feed='https://store.steampowered.com/feeds/news/app/381210/?l=english';
export const newsUrl='https://store.steampowered.com/news/app/381210/';
export function wantsNews(question){
  return /\b(?:patch(?:es| notes)?|hotfix|bugfix|balance update|developer update|steam news)\b|补丁|平衡更新|开发者日志|版本更新/i.test(question)
    || /latest|recent|newest|最新|最近|近期/i.test(question)&&/\b(?:news|updates?|announcements?|events?)\b|新闻|公告|游戏活动|游戏更新/i.test(question);
}

async function rssItems(){
  const response=await fetch(feed,{redirect:'manual',signal:AbortSignal.timeout(3500),cf:{cacheEverything:true,cacheTtl:300}});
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
  return items;
}

// Steam news IDs differ from store event IDs. Link to the official archive
// rather than constructing a broken event URL from a news ID.
async function apiItems(){
  const url='https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=381210&count=6&maxlength=4500&feeds=steam_community_announcements';
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(3500)});
  if(!response.ok)throw Error('News API unavailable');
  const {appnews}=await response.json();
  if(appnews?.appid!==381210)return [];
  return appnews.newsitems.filter(n=>n.appid===381210&&n.feedname==='steam_community_announcements')
    .map(n=>({url:newsUrl,title:clean(n.title).slice(0,150),contents:clean(n.contents).replace(/\[\/?[a-z][^\]]*\]/gi,' '),time:n.date*1000}))
    .filter(n=>n.title&&n.contents&&Number.isFinite(new Date(n.time).getTime()));
}

export async function announcements(){
  let items=await rssItems().catch(()=>[]);
  if(!items.length)items=await apiItems();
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
