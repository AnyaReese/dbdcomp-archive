import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const base='https://anyareese.me/dbdcomp-archive/';
const sitemap=readFileSync('dist/sitemap-0.xml','utf8');
const pages=readdirSync('dist',{recursive:true}).filter(p=>p.endsWith('index.html'));
for(const page of pages){
  const url=base+page.slice(0,-10);
  const html=readFileSync('dist/'+page,'utf8');
  if(url.endsWith('/ask/')){
    assert(html.includes('content="noindex"')&&!sitemap.includes('<loc>'+url+'</loc>'),page);
    continue;
  }
  assert(html.includes('rel="canonical" href="'+url+'"'),page);
  assert(html.includes('property="og:url" content="'+url+'"'),page);
  assert(html.includes('property="og:image" content="'+base+'share/'+(page.startsWith('en/')?'en':'zh')+'.png"'),page);
  assert(sitemap.includes('<loc>'+url+'</loc>'),page);
}
for(const lang of ['zh','en']){
  const png=readFileSync('dist/share/'+lang+'.png');
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
}
console.log(pages.length,'pages checked including redirects and bilingual social previews');
