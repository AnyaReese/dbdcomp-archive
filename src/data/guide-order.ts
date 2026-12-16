import {picks} from './creator-picks';
import dates from './guide-dates.json';
export const published:Record<string,number>=dates;
export const recentPicks=[...picks].sort((a,b)=>(published[b.id]||0)-(published[a.id]||0));
export const guideDay=(id:string)=>published[id]?new Date((published[id]+28800)*1000).toISOString().slice(0,10):'';
