const key='dbdcomp:views:v1';
const windowMs=30*60*1000;

// Independent random tokens. No path, search parameters or persistent browser ID leave the page.
export function visitTokens(storage,pathname,now=Date.now()){
  const path=pathname.replace(/\/index\.html$/,'/').replace(/\/+$/,'');
  const day=new Date(now).toISOString().slice(0,10);
  let old;
  try{old=JSON.parse(storage.getItem(key));}catch{}
  const pages=Object.fromEntries(Object.entries(old?.pages??{}).filter(([,p])=>p?.until>now&&p.until<=now+windowMs));
  const visitor=old?.day===day&&old.visitor||crypto.randomUUID();
  const page=pages[path]??={token:crypto.randomUUID(),until:now+windowMs};
  storage.setItem(key,JSON.stringify({day,visitor,pages}));
  return {visitor,page:page.token};
}

export async function countVisit(){
  if(location.origin!=='https://anyareese.me'||window.self!==window.top)return;
  try{
    let body;
    try{
      const tokens=()=>{
        if(localStorage.getItem('dbdcomp:exclude')==='1'||navigator.webdriver)return;
        return JSON.stringify(visitTokens(localStorage,location.pathname));
      };
      body=navigator.locks?await navigator.locks.request(key,tokens):tokens();
    }catch{ /* No storage: only read the totals. */ }
    const res=await fetch('https://dbdcomp-archive-api.anyalin.workers.dev/api/views',{
      method:body?'POST':'GET',body,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store'
    });
    if(!res.ok)return;
    const {total,today}=await res.json();
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(today))return;
    const label=document.getElementById('archive-views');
    label.querySelector('[data-total]').textContent=total.toLocaleString(document.documentElement.lang);
    label.querySelector('[data-today]').textContent=today.toLocaleString(document.documentElement.lang);
    label.hidden=false;
  }catch{ /* The archive remains usable without analytics. */ }
}
