import knowledge from '../src/data/knowledge/vol-18.json' with { type: 'json' };
import issues from '../src/data/issues.json' with { type: 'json' };

const issue = issues.find(({ id }) => id === knowledge.issueId);
const normalize = (text) => text.normalize('NFKC').toLowerCase()
  .replace(/(?<=\p{Script=Han})(?=[a-z\d])|(?<=[a-z\d])(?=\p{Script=Han})/gu, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const concepts = [
  ...knowledge.glossary.map(({ zh, en, aliases }) => [zh, en, ...aliases]),
  ...knowledge.teams.map(({ name, aliases }) => [name, ...aliases]),
  ...new Set(knowledge.playerRecords.map(({ handle }) => handle))
].map((entry) => (Array.isArray(entry) ? entry : [entry]).map(normalize));

function matches(text, alias) {
  return /\p{Script=Han}/u.test(alias) ? text.includes(alias) : ` ${text} `.includes(` ${alias} `);
}

export function retrieve(question) {
  const query = normalize(question);
  const requested = concepts.filter((aliases) => aliases.some((alias) => matches(query, alias)));
  return issue.blocks.flatMap((block, index) => {
    const text = block.nodes?.map(({ text }) => text).join('') ?? '';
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
