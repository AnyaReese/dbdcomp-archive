import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {sign} from 'node:crypto';

const path=process.argv.includes('--probe-gemini')?'/api/check-gemini':'/api/monitor';
const time=String(Date.now()), body='{}';
const key=readFileSync(process.env.ARCHIVE_SIGNING_KEY || homedir()+'/Library/Application Support/DBDCOMP/extract.pem');
const signature=sign('sha256',Buffer.from('POST '+path+'\n'+time+'\n'+body),{key,dsaEncoding:'ieee-p1363'}).toString('base64');
const response=await fetch('https://dbdcomp-archive-api.anyalin.workers.dev'+path,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'X-Archive-Time':time,'X-Archive-Signature':signature,'Content-Type':'application/json'},body
});
if(path==='/api/check-gemini'){console.log(await response.json());process.exit(response.ok?0:1);}
if(!response.ok)throw Error('Monitor HTTP '+response.status);
const data=await response.json();
console.log('GitHub Actions',data.github?'正常':data.githubError||'未知');
console.log('备用额度预留',data.pool??{});
console.log('累计浏览量',data.total??'暂不可用');
console.log('今日访客 (UTC)',data.visitorsToday??'暂无数据');
console.log('开始统计',new Date(data.start).toISOString(),'· UTC，首日及当天为部分数据');
console.table(Object.entries(data.days??{[new Date().toISOString().slice(0,10)]:data.today}).sort(([a],[b])=>a.localeCompare(b)).map(([date,row])=>({
  date,缓存:row.cacheHits??0,免费备用:row.free??0,付费备用:row.paid??0,浏览量:row.views,访客:row.visitors??"—",问答:row.asks,未命中或不可用:row.misses,新增简报:row.reports,新增专栏:row.guides,译稿:row.translated,估算Neurons:Math.round(row.neurons),缺用量:row.unknown
})));
console.log('连续模型异常',data.failures,'· 译稿异常',Object.keys(data.errors).length,'· 超期队伍',data.kb.teams.length,'· 疑似冲突',data.kb.conflicts);
console.log('线上归档',data.pages??'暂不可用','最近成功同步所在任务',data.github?.sync?.lastSuccess??'未知');
if(data.translations){
  console.log('待译',data.translations.waiting,'· 今日批次',data.translations.calls);
  console.table(data.translations.jobs);
}
if(data.today.tasks)console.table(Object.entries(data.today.tasks).map(([task,t])=>({
  功能:task,调用:t.calls,错误:t.errors,限流:t.limited,平均毫秒:Math.round(t.ms/t.calls),估算Neurons:Math.round(t.neurons)
})));
