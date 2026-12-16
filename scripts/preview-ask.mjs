import {announcements,wantsNews,newsUrl} from '../worker/live.mjs';
import {recall} from '../worker/conversation.mjs';
import {basicDbdAnswer} from '../src/data/knowledge/dbd-basics.mjs';
import {mentionedPlayers} from '../src/data/knowledge/player-teams.mjs';
import labels from '../src/data/balance-zh.json' with {type:'json'};

export async function previewAsk(req,res){
    if(req.method!=='POST'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)){
      res.writeHead(403).end();return;
    }
    const reply=data=>{res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
    try{
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req){body+=chunk;if(body.length>16384){res.writeHead(413).end();return;}}
      const {question,history=[]}=JSON.parse(body);
      const remembered=recall(question,history);
      if(remembered)return reply(remembered);
      const en=!/\p{Script=Han}/u.test(question);
      const last=history.findLast(t=>!recall(t.question,[]))?.question||'';
      const depends=/^(?:那|所以|然后|这个|这次|这里|其中|具体|怎么改|改了|哪些|他|她|它|他们|第[一二三四五]|what about|how about|and |did (?:he|she|they)|what did (?:he|she|they)|which ones?|who (?:was|got)|what changed)/i.test(question);
      const related=depends&&!mentionedPlayers(question).length;
      if(wantsNews(question)||(related&&wantsNews(last))){
        try{
          const {sources,text,checkedAt}=await announcements();
          const index=Math.max(0,sources.findIndex(s=>/patch|balance update|hotfix/i.test(s.title)));
          const excerpt=text.split(/\n\n(?=\[\d+\])/)[index].split('\n').slice(1).join(' ');
          const names=Object.entries(labels.killers).filter(([name])=>excerpt.includes(name));
          const summary=names.map(([name,zh])=>en?name:zh+' ('+name+')').join(en?', ':'、');
          const changes=excerpt.match(/(?:Increased|Decreased|Reduced|Adjusted) [^()]{1,140}?\(was [^)]+\)/gi)??[];
          const intro=(en?'Steam announcement · ':'Steam 官方公告 · ')+sources[index].title;
          const focus=names.find(([name,zh])=>question.toLowerCase().includes(name.toLowerCase())||question.includes(zh));
          const lines=focus?excerpt.split(focus[0]).slice(1).join(' ').split('Dev note:')[0].slice(0,380):changes.slice(0,6).join('\n');
          return reply({answer:[intro,summary&&(en?'Mentioned in the update: ':'公告涉及 ')+summary,(en?'Official excerpt':'公告原文节选')+'\n'+(lines||excerpt.slice(0,480))].filter(Boolean).join('\n\n'),sources:[sources[index]],checkedAt});
        }catch{return reply({answer:en?'Steam could not be reached.':'暂时无法读取 Steam 公告。',sources:[{title:'Steam',url:newsUrl}]});}
      }
      const combined=related&&last?last+' '+question:question;
      const direct=basicDbdAnswer(combined);
      if(direct)return reply(direct);
      // Only send the current question and public player handles to the old API.
      const players=related?mentionedPlayers(last):[];
      if(players.length>1)return reply({answer:en?'Which player do you mean?':'你指的是哪位选手？',sources:[]});
      return reply({forward:players.length===1?(players[0]+' '+question).slice(0,320):question});
    }catch{res.writeHead(400).end();}
}
