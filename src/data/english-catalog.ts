import releases from './review-releases.json';
import issues from './issues.json';
import published from './english-editions.json';
import drafts from './english-drafts.json';

const titles: Record<string, string> = {
  'special-53619180': 'Special Report — DBDR Masters Wrap-up',
  'vol-17': 'Vol. 17 — AHL, Masters and Revival',
  'vol-16': 'Vol. 16 — AHL, Masters and Tree Sea Friendly',
  'vol-15-53357303': 'Vol. 15 — Western Tournaments and Friendly Preview',
  'vol-15': 'Vol. 15 — Western Tournaments and OSL',
  'vol-14': 'Vol. 14 — Tree Sea Friendly, Western Tournaments and OSL',
  'vol-13': 'Vol. 13 — Tree Sea Summit, Western Tournaments and OSL',
  'vol-12': 'Vol. 12 — LAN, Tree Sea Friendly and OSL',
  'vol-11': 'Vol. 11 — DBDL Recap, OSL and Publication Break',
  'vol-10': 'Vol. 10 — DBDL and OSL',
  'vol-9': 'Vol. 9 — DBDL, OSL and Special Coverage',
  'vol-8': 'Vol. 8 — DBDL, OSL and Other Tournaments',
  'vol-7': 'Vol. 7 — DBDL and OSL',
  'vol-6': 'Vol. 6 — DBDL and OSL',
};

const articleDrafts: Record<string, Array<string | string[]>> = drafts;

export const englishReports = issues.flatMap((issue) => {
  const release = releases.find(item => item.slug === issue.slug);
  if (release) {
    const blocks = release.ids.map((id, i) => id === null
      ? {type:'paragraph',nodes:[{type:'text',text:release.draft[i][0]}]}
      : issue.blocks[id]);
    return [{issue:{...issue,blocks},slug:issue.slug,title:release.title,status:'Reviewed',summary:'',draft:release.draft}];
  }
  const edition = published.find(({ slug }) => slug === issue.slug);
  const draft = articleDrafts[issue.slug];
  if (edition && issue.slug === 'vol-18') return [{ issue, ...edition, draft: null }];
  if (!draft || draft.length !== issue.blocks.length) return [];
  if (edition) return [{ issue, ...edition, draft }];
  return [{
    issue, slug: issue.slug, draft,
    title: titles[issue.slug] ?? `Vol. ${issue.volume}`,
    status: 'Full translation',
    summary: '',
  }];
});
