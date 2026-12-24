// Only the archive listings shorten the original report headline.
export function cardTitle(title:string,english=false){
  return title.replace(/^DBDCOMP(?:赛事简报| Match Brief)\s*/i,'')
    .replace(/^vol\.\s*(\d+)\s*[（(]([^（）()]+)[）)]$/i,english?'Vol. $1 $2':'Vol.$1 $2')
    .replace(/^vol\.\s*/i,english?'Vol. ':'Vol.');
}
