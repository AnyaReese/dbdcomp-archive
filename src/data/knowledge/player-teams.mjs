import knowledge from './vol-18.json' with { type: 'json' };
import players from './player-records.json' with { type: 'json' };

export const normalize = (text) => text.normalize('NFKC').toLowerCase()
  .replace(/(?<=\p{Script=Han})(?=[a-z\d])|(?<=[a-z\d])(?=\p{Script=Han})/gu, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function matches(text, alias) {
  return /\p{Script=Han}/u.test(alias) ? text.includes(alias) : ` ${text} `.includes(` ${alias} `);
}

export function playerTeams(question) {
  if (!/哪(?:个|支|一支|些)?(?:战)?队|什么(?:队|战队)|效力|所属(?:队伍|战队)|which team|what team|play(?:s|ed)? for/i.test(question)) return null;
  const query = normalize(question);
  const records = [
    ...knowledge.playerRecords.map((record) => ({ date: knowledge.publishedAt.slice(0, 10), ...record })),
    ...players,
  ];
  return records.filter(({ handle, aliases = [] }) =>
    [handle, ...aliases].some((name) => name && matches(query, normalize(name)))
  ).map(({ handle, team, event, match, date, role, section, sourceUrl, sourceTitle }) => ({
    handle, team, event, match, date, role,
    source: {
      title: sourceTitle ?? 'DBDCOMP Vol. 18',
      section: knowledge.sections.find(({ id }) => id === section)?.en,
      url: sourceUrl ?? knowledge.sourceUrl,
    },
  }));
}

