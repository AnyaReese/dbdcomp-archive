import {readFileSync,writeFileSync} from 'node:fs';
import {sourceVersion} from '../../worker/source-version.mjs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function project(payload,issues){
  const {slug,edition}=payload;
  assert.equal(slug,'vol-20');
  if(edition===null)return [];
  const source=issues.find(issue=>issue.slug===slug);
  assert(source&&edition.slug===slug&&edition.version===await sourceVersion(source),'Source changed. Review again.');
  assert(typeof edition.title==='string'&&edition.title.trim());
  const ids=edition.blocks?edition.sourceIds:source.blocks.map((_,i)=>i);
  assert(Array.isArray(ids)&&ids.length>0&&ids.length===(edition.blocks??edition.draft).length);
  const draft=ids.map((id,i)=>{
    assert(id===null||(Number.isInteger(id)&&source.blocks[id]));
    const block=source.blocks[id], row=edition.blocks?.[i];
    if(block?.type==='image'){
      const alt=row?row.alt:edition.draft[i];
      assert.equal(typeof alt,'string');
      return alt;
    }
    const texts=row?row.nodes.map(n=>n.text):edition.draft[i];
    assert(Array.isArray(texts)&&texts.length===(block?.nodes.length??1)&&texts.every(t=>typeof t==='string'));
    return texts;
  });
  // Only text and source positions. All public links and media come from the checked-in original.
  return [{slug,title:edition.title,ids,draft}];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const response=await fetch('https://dbdcomp-editions.anyalin.workers.dev/vol-20',{redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Edition feed unavailable');
  const payload=await response.json();
  const released=await project(payload,JSON.parse(readFileSync('src/data/issues.json')));
  if(process.env.RUNNER_TEMP)writeFileSync(process.env.RUNNER_TEMP+'/review-version.json',JSON.stringify({id:payload.release??null,live:released.length>0}));
  writeFileSync('src/data/review-releases.json',JSON.stringify(released)+'\n');
}
