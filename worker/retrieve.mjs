import knowledge from '../src/data/knowledge/vol-18.json' with { type: 'json' };
import issue from './issue.generated.json' with { type: 'json' };
import { matches, normalize } from '../src/data/knowledge/player-teams.mjs';
export { playerTeams } from '../src/data/knowledge/player-teams.mjs';

const concepts = [
  ...knowledge.glossary.map(({ zh, en, aliases }) => [zh, en, ...aliases]),
  ...knowledge.teams.map(({ name, aliases }) => [name, ...aliases]),
  ...knowledge.playerRecords.map(({ handle, aliases = [] }) => [handle, ...aliases])
].map((entry) => (Array.isArray(entry) ? entry : [entry]).map(normalize));

export function retrieve(question) {
  const query = normalize(question);
  const requested = concepts.filter((aliases) => aliases.some((alias) => matches(query, alias)));
  return issue.paragraphs.flatMap((text, index) => {
    const normalized = normalize(text);
    const score = requested.filter((aliases) => aliases.some((alias) => matches(normalized, alias))).length;
    return score ? [{ index, text, score }] : [];
  }).sort((a, b) => b.score - a.score || a.index - b.index)[0];
}

export function sourceFor(index) {
  const section = knowledge.sections.find(({ blockRange: [start, end] }) => start <= index && index < end);
  return {
    title: issue.title,
    section: section?.en,
    url: knowledge.sourceUrl,
    block: index,
  };
}
