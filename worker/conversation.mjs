// Keep the original turn distinct from the standalone retrieval query.
export function conversation(history,original){
  if(!history.length)return {};
  return {history,original};
}

export function recall(question,history){
  const q=question.trim().replace(/[？?。！!]+$/,'').trim();
  const zh=/\p{Script=Han}/u.test(q);
  const previous=/^(?:我)?(?:刚才|刚刚|刚|之前|上次|上一轮|上一个问题|上个问题)(?:我)?(?:问(?:了|的)?(?:你)?(?:的)?(?:问题)?)?(?:是)?(?:什么|啥|哪一题)(?:了|来着|呢)?$|^what (?:did i (?:just |previously )?ask(?: you)?(?: last| before)?|was my (?:previous|last) question)$/i;
  const list=/^(?:我(?:刚才|之前)?问过哪些问题|what (?:have i asked|did i ask) so far)$/i;
  if(!previous.test(q)&&!list.test(q))return;
  if(!history.length)return {answer:zh?'这段对话里还没有上一条问题。':'There is no earlier question in this chat.',sources:[]};
  const questions=history.slice(list.test(q)?-3:-1).map(t=>t.question);
  return {answer:(zh?'你之前问的是':'You asked')+' '+questions.map(t=>zh?'「'+t+'」':'“'+t+'”').join(' / '),sources:[]};
}
