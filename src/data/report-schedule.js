import { blockText } from './report-format.js';

export const isTournamentTitle = (text) => text.length < 32 && (
  /(?:赛|赛第一周|赛第二周|季后赛第一轮|大师赛决赛)$/.test(text) ||
  /^(?:AHL|DBDR|Revival|COTF)/.test(text) ||
  /^其他(?:比赛|赛事)$/.test(text)
);

export const isScheduleHeading = (text) => /预告|赛程|^本周.*赛事/.test(text);

const isTime = (text) => /^周[一二三四五六日]\s*(?:\d|凌晨|早上|上午|中午|下午|晚上?|北京时间)/.test(text);
const team = '[\\p{L}\\p{N}_.+()（） -]{1,40}';
const matchup = new RegExp(`^${team}(?:\\s+vs\\s+|\\s*🆚\\s*)${team}$`, 'iu');
export const isMatch = (text) => matchup.test(text);

const isRound = (text) => /^(?:第[一二三四五六七八九十\d]+[局轮]|BO\d|BP待定)/i.test(text);
const isPickList = (text) => /^[\p{Script=Han}]+(?:\s+[\p{Script=Han}]+)+$/u.test(text);
const isNote = (text) => /^[【（(]/.test(text);

export function scheduleItems(blocks, translate = (block) => block.nodes.map(({ text }) => text)) {
  const entries = blocks.map((block) => {
    if (!block.nodes || block.nodes.some(({ type }) => type === 'link')) return { block, text: '', display: '' };
    const parts = translate(block);
    const text = blockText(block);
    const display = parts.join(' ').trim().replace(/ +([.,!?])/g, '$1');
    const lastNode = block.nodes.at(-1)?.text.trim();
    if (isTime(text) && block.nodes.length > 1 && isMatch(lastNode)) {
      return {
        block, text, display,
        time: parts.slice(0, -1).join(' ').trim(),
        match: parts.at(-1).trim(),
      };
    }
    return { block, text, display };
  });

  const items = [];
  let group;
  let pendingTitle;
  const addCard = (card) => {
    if (!group) {
      group = { title: pendingTitle?.display, events: [] };
      items.push({ group });
      pendingTitle = undefined;
    }
    group.events.push(card);
  };

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const next = entries[index + 1];
    const after = entries[index + 2];
    if (!entry.text && entry.block.type !== 'image' && !entry.block.nodes?.some(({ type }) => type === 'link')) continue;
    if (/^[—–-]+$/.test(entry.text)) continue;

    const titleBeforeFixture = isTournamentTitle(entry.text) && !isMatch(entry.text) && !isTime(entry.text)
      && !/。|！|？/.test(entry.text)
      && (isTime(next?.text ?? '') || (isMatch(next?.text ?? '') && isTime(after?.text ?? '')));
    if (titleBeforeFixture) {
      pendingTitle = entry;
      group = undefined;
      continue;
    }

    // Some series list the matchup once, before their first scheduled round.
    const matchBeforeTime = isMatch(entry.text) && isTime(next?.text ?? '');
    const timing = matchBeforeTime ? next : entry;
    if (isTime(timing.text)) {
      let cursor = index + (matchBeforeTime ? 2 : 1);
      const card = { time: timing.time ?? timing.display, match: timing.match ?? '', details: [] };
      const possibleNote = entries[cursor];
      if (!card.match && !matchBeforeTime && isNote(possibleNote?.text ?? '') && isMatch(entries[cursor + 1]?.text ?? '')) {
        card.details.push(possibleNote.display);
        cursor++;
      }
      const following = entries[cursor];
      if (matchBeforeTime) {
        card.match = entry.display;
      } else if (!card.match && isMatch(following?.text ?? '')) {
        card.match = following.display;
        cursor++;
      } else if (!card.match && /^第[一二三四五六七八九十\d]+轮\s*BO/i.test(following?.text ?? '')) {
        card.match = group?.events.at(-1)?.match ?? '';
      }

      if (card.match) {
        while (isRound(entries[cursor]?.text ?? '') || isPickList(entries[cursor]?.text ?? '')) {
          card.details.push(entries[cursor].display);
          cursor++;
        }
        addCard(card);
        index = cursor - 1;
        continue;
      }
    }

    if (/BP(?:情况)?为[：:]$/.test(entry.text) && isRound(next?.text ?? '')) {
      const card = { lead: entry.display, details: [] };
      while (isRound(entries[index + 1]?.text ?? '')) {
        card.details.push(entries[++index].display);
      }
      addCard(card);
      continue;
    }

    // Keep prose, image blocks, and links in their original order.
    if (pendingTitle) {
      items.push({ block: pendingTitle.block });
      pendingTitle = undefined;
    }
    items.push({ block: entry.block });
    group = undefined;
  }
  if (pendingTitle) items.push({ block: pendingTitle.block });
  return items;
}
