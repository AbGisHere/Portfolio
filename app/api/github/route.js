import { SITE } from '../../site';

/**
 * (0.6.26) The OS Browser's GitHub page: the owner's public repos, from
 * GitHub's public API, read here on the server (the page's CSP connects to
 * 'self' only, and github.com refuses to be framed). Cached for ten
 * minutes, so edits on GitHub show soon; forks left out. Each repo's
 * homepage (its live site) is passed on, with https:// added when missing.
 */
export const revalidate = 600;

const login = new URL(SITE.github).pathname.replace(/\//g, '');

export async function GET() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-browser' };
  const res = await fetch(`https://api.github.com/users/${login}/repos?sort=pushed&per_page=100`, {
    headers,
    next: { revalidate },
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!res?.ok) return Response.json({ error: 'unavailable' }, { status: 502 });
  const repos = (await res.json())
    .filter(r => !r.fork && !r.private && r.name.toLowerCase() !== `${login}.github.io`.toLowerCase())
    .map(r => ({
      name: r.name,
      description: r.description || '',
      language: r.language || '',
      stars: r.stargazers_count,
      url: r.html_url,
      homepage: r.homepage ? (/^https?:\/\//i.test(r.homepage) ? r.homepage : `https://${r.homepage}`) : '',
      pushed: r.pushed_at,
    }));
  return Response.json(
    { login, url: SITE.github, repos },
    { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600' } },
  );
}
