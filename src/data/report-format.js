export const blockText = (block) => (block.nodes ?? []).map(({ text }) => text).join('').trim();

const isSpoilerWarning = (text) => text === '【剧透预警】';

export function paragraphClass(block) {
  const text = blockText(block);
  if (isSpoilerWarning(text)) return 'reading-label';
  if (/^阅前须知[：:]?$/.test(text)) return 'reading-label';
  if (/^(?:本赛事简报旨在|有关最新赛季AHL|简报内容包括但不限于)/.test(text)) return 'reading-callout';
  return undefined;
}

export function isRepeatedSpoilerWarning(blocks, index) {
  return index > 0 && isSpoilerWarning(blockText(blocks[index])) && isSpoilerWarning(blockText(blocks[index - 1]));
}
