import { SITE } from '../../site';

/**
 * (0.6.26) The OS Browser's GitHub page: the owner's public repos, from
 * GitHub's public API, read here on the server (the page's CSP connects to
 * 'self' only, and github.com refuses to be framed). Cached for an hour;
 * forks left out.
 */
export const revalidate = 3600;

const login = new URL(SITE.github).pathname.replace(/\//g, '');

export async function GET() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-browser' };
  const res = await fetch(`https://api.github.com/users/${login}/repos?sort=pushed&per_page=100`, { headers, next: { revalidate } }).catch(() => null);
  if (!res?.ok) return Response.json({ error: 'unavailable' }, { status: 502 });
  const repos = (await res.json())
    .filter(r => !r.fork && !r.private && r.name.toLowerCase() !== `${login}.github.io`.toLowerCase())
    .map(r => ({
      name: r.name,
      description: r.description || '',
      language: r.language || '',
      stars: r.stargazers_count,
      url: r.html_url,
      homepage: r.homepage || '',
      pushed: r.pushed_at,
    }));
  return Response.json({ login, url: SITE.github, repos });
}
