import { useFeed, useFeedChoice } from './feed';

export const periods = ['daily', 'weekly', 'monthly'] as const;
export type Period = (typeof periods)[number];
export const usePeriod = (id: string) => useFeedChoice(id, periods);
export type Repository = {
  full_name: string;
  description: string;
  language: string;
  stars: number;
};

const days = { daily: 1, weekly: 7, monthly: 30 };

export function repositoryQuery(period: Period, now: number) {
  const since = new Date(now - days[period] * 86400000).toISOString().slice(0, 19) + 'Z';
  return new URLSearchParams({
    q: 'created:>=' + since,
    sort: 'stars',
    order: 'desc',
    per_page: '30',
  });
}

type Result = {
  full_name: string;
  description?: string | null;
  language?: string | null;
  stargazers_count: number;
};

export function parseRepositories(data: { items: Result[] }): Repository[] {
  const repos = data.items
    .filter(
      (r) =>
        typeof r?.full_name === 'string' &&
        /^[\w-]+\/[\w.-]+$/.test(r.full_name) &&
        !/\/\.{1,2}$/.test(r.full_name) &&
        Number.isSafeInteger(r.stargazers_count) &&
        r.stargazers_count >= 0,
    )
    .map((r) => ({
      full_name: r.full_name,
      stars: r.stargazers_count,
      description: typeof r.description === 'string' ? r.description : '',
      language: typeof r.language === 'string' ? r.language : '',
    }));
  if (!repos.length) throw new Error('Empty search results');
  return repos;
}

export function useTrending(period: Period) {
  return useFeed(
    'lifetab:rising:' + period,
    async (signal) => {
      const at = Date.now();
      const res = await fetch(
        'https://api.github.com/search/repositories?' + repositoryQuery(period, at),
        { signal, credentials: 'omit', referrerPolicy: 'no-referrer' },
      );
      if (!res.ok) throw new Error(String(res.status));
      return { repos: parseRepositories(await res.json()), at };
    },
    60 * 60_000,
  );
}
