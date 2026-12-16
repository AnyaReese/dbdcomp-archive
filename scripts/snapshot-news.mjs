import {writeFile} from 'node:fs/promises';
import {announcements} from '../worker/live.mjs';

const news=await announcements().catch(()=>null);
if(news){
  await writeFile(new URL('../worker/news-snapshot.mjs',import.meta.url),'export default '+JSON.stringify(news)+';\n');
  console.log('Steam snapshot',news.checkedAt,news.sources.length);
}else console.warn('Steam unavailable during deploy. Worker will use live feeds only.');
