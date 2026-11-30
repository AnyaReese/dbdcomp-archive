export const isTournamentTitle = (text) => text.length < 32 && (
  /(?:赛|赛第一周|赛第二周|季后赛第一轮|大师赛决赛)$/.test(text) ||
  /^(?:AHL|DBDR|Revival)/.test(text)
);
const isTime = (text) => /^周[一二三四五六日]/.test(text);
export const isMatch = (text) => /^[A-Za-z0-9][A-Za-z0-9 _-]{0,28}\s(?:VS|vs|🆚)\s[A-Za-z0-9][A-Za-z0-9 _-]{0,28}(?:\s.*)?$/.test(text);

export function scheduleGroups(blocks, getText, translate = getText) {
  const intro = [];
  const groups = [];
  let group;
  let event;
  let lastMatch = '';
  const flushEvent = () => {
    if (event && (event.time || event.match || event.details.length)) {
      group?.events.push(event);
      if (event.match) lastMatch = event.match;
    }
    event = undefined;
  };
  for (const block of blocks) {
    const text = getText(block);
    const display = translate(block);
    if (!text || /^—+$/.test(text)) continue;
    if (isTournamentTitle(text)) {
      flushEvent();
      lastMatch = '';
      group = { title: display, events: [], notes: [] };
      groups.push(group);
    } else if (!group) {
      intro.push(block);
    } else if (isTime(text)) {
      if (event?.time) flushEvent();
      event ??= { time: '', match: lastMatch, inheritedMatch: Boolean(lastMatch), details: [] };
      event.time = display;
    } else if (isMatch(text)) {
      if (event?.match && !event.inheritedMatch) flushEvent();
      event ??= { time: '', match: '', inheritedMatch: false, details: [] };
      event.match = display;
      event.inheritedMatch = false;
    } else if (/^(?:第[一二三]轮)?BO\d/i.test(text) || text.length < 34) {
      event ??= { time: '', match: lastMatch, inheritedMatch: Boolean(lastMatch), details: [] };
      event.details.push(display);
    } else {
      flushEvent();
      group.notes.push(display);
    }
  }
  flushEvent();
  return { intro, groups };
}
