import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {setTimeout as pause} from 'node:timers/promises';
import {authors,picks} from '../src/data/creator-picks.ts';

const dir=new URL('../public/images/guides/',import.meta.url);
const manifest=new URL('../src/data/guide-covers.json',import.meta.url);
await mkdir(dir,{recursive:true});
const index=JSON.parse(await readFile(manifest,'utf8').catch(e=>{if(e.code==='ENOENT')return '{}';throw e}));
const get=url=>execFileSync('curl',['-fsSL',...(url.includes('/opus/')?['-A','Mozilla/5.0']:[]),'--max-time','18','--retry','1',url],{maxBuffer:5000000});
for(const pick of picks){
  const {id,video,url}=pick;
  if(index[id]&&!process.argv.includes('--refresh'))continue;
  try{
    let pic,seconds=0,parts=0;
    if(video){
      const {data,code}=JSON.parse(get('https://api.bilibili.com/x/web-interface/view?bvid='+id));
      if(data?.bvid!==id||String(data.owner.mid)!==authors[pick.author].uid)throw Error('Check video and author '+code);
      pic=data.pic;seconds=data.duration;parts=data.videos;
    }else{
      const page=get(url).toString();
      const match=page.match(/<img[^>]+src="(?:https?:)?(\/\/i\d+\.hdslb\.com\/bfs\/new_dyn\/[\da-f]+\.(?:jpg|jpeg|png|webp))/i);
      if(!match)throw Error('No post image');
      pic='https:'+match[1];
    }
    const source=new URL(pic);
    if(!/^i\d+\.hdslb\.com$/.test(source.host)||!source.pathname.startsWith('/bfs/'))throw Error('Unexpected image host');
    const cover=get('https://'+source.host+source.pathname+'@640w.webp');
    if(cover.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP');
    await writeFile(new URL(id+'.webp',dir),cover);
    index[id]={seconds,parts};
    console.log(id,cover.length);
  }catch(e){
    console.warn(id,e.message.slice(0,110));
    if(video)process.exitCode=1;
  }
  await pause(350);
}
await writeFile(manifest,JSON.stringify(index,null,2)+'\n');
