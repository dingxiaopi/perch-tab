import { useFeed, useFeedChoice } from './feed';

export const periods = ['daily', 'weekly', 'monthly'] as const;
export type Period = (typeof periods)[number];
export const usePeriod = (id: string) => useFeedChoice(id, periods);
export type Repository = {
  full_name: string;
  description: string;
  language: string;
  language_color: string;
  stars: number;
  delta_stars: number;
};
type Snapshot = { generated_at: string; since: Period; list: Repository[] };

export function parseSnapshot(data: Snapshot, period: Period) {
  if (data.since !== period || !Number.isFinite(Date.parse(data.generated_at)))
    throw new Error('Invalid snapshot');
  const repos = data.list
    .filter(
      (r) =>
        typeof r?.full_name === 'string' &&
        /^[\w-]+\/[\w.-]+$/.test(r.full_name) &&
        !r.full_name.endsWith('/.') &&
        !r.full_name.endsWith('/..') &&
        Number.isFinite(r.stars) &&
        Number.isFinite(r.delta_stars),
    )
    .map((r) => ({
      full_name: r.full_name,
      stars: r.stars,
      delta_stars: r.delta_stars,
      language: typeof r.language === 'string' ? r.language : '',
      language_color: /^#[a-f\d]{6}$/i.test(r.language_color) ? r.language_color : '#8295ab',
      description: typeof r.description === 'string' ? r.description : '',
    }));
  if (!repos.length) throw new Error('Empty snapshot');
  return { repos, at: data.generated_at };
}

export function useTrending(period: Period) {
  return useFeed(
    'lifetab:trending:' + period,
    async (signal) => {
      const res = await fetch(
        'https://raw.githubusercontent.com/chenrongjian/github-trending-data/main/data/' +
          period +
          '/all.json',
        { signal, credentials: 'omit', referrerPolicy: 'no-referrer' },
      );
      if (!res.ok) throw new Error(String(res.status));
      return parseSnapshot(await res.json(), period);
    },
    60 * 60_000,
  );
}
