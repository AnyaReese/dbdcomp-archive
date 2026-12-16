import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
await mkdir('public/share',{recursive:true});
for(const en of [true,false]){
const accent='#ff684e',white='#fffaf1',muted='#bac8c7';
const label=(x,y,text,size,color=white,weight=500,spacing=0,family='Helvetica Neue, Helvetica, Arial, PingFang SC, sans-serif')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="'+family+'" font-size="'+size+'" letter-spacing="'+spacing+'" font-weight="'+weight+'">'+text+'</text>';
let bracket='';
for(let i=0;i<8;i++){
  const y=100+i*60;
  bracket+='<path d="M781 '+y+'h95" stroke="'+(i===2?accent:'#587071')+'" stroke-width="4"/>';
  bracket+='<circle cx="781" cy="'+y+'" r="7" fill="'+(i===2?accent:'#96a8a7')+'"/>';
}
for(let i=0;i<4;i++){
  const y=100+i*120;
  bracket+='<path d="M876 '+y+'v60m0 -30h90" stroke="#587071" stroke-width="4"/>';
}
bracket+='<path d="M966 130v120m0 -60h88M966 370v120m0 -60h88M1054 190v240m0 -120h65" stroke="#587071" stroke-width="4"/><path d="M781 220H876V250H966V190H1054V310H1119" stroke="'+accent+'" stroke-width="6"/>';
for(const [x,y] of [[876,250],[966,190],[1054,310],[1119,310]])bracket+='<circle cx="'+x+'" cy="'+y+'" r="9" stroke="#11191c" stroke-width="4" fill="'+accent+'"/>';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#375051"/></pattern></defs><rect width="1200" height="630" fill="#10191b"/><rect x="710" y="45" width="450" height="505" fill="url(#dots)"/><g fill="none" stroke-linejoin="round">'+bracket+'</g><path d="M70 84h49" stroke="'+accent+'" stroke-width="7"/>'+
label(138,91,en?'DEAD BY DAYLIGHT':'黎明杀机',22,muted,700,3)+
label(62,250,'DBDCOMP',115,white,800,-5)+
label(70,338,en?'Competitive archive':'中英文赛事资料库',en?59:60,white,700,-1)+
label(72,412,en?'Match reports in English and Chinese':'双语简报、赛事实录与规则查询',32,muted,400)+
label(72,461,en?'Source-linked Q&amp;A and a build checker':'查找原文出处，核对比赛配装',32,muted,400)+
'<path d="M70 528H690" stroke="#476061" stroke-width="2"/>'+
label(71,575,'anyareese.me/dbdcomp-archive/'+(en?'en/':''),23,accent,600,0.2)+
label(924,575,en?'UNOFFICIAL':'非官方资料站',18,muted,600,2)+'</svg>';
await sharp(Buffer.from(svg)).png().toFile('public/share/'+(en?'en':'zh')+'.png');
}
