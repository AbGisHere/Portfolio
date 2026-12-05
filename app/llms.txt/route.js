import { SITE } from '../site';

// A plain-markdown summary for LLM agents (llmstxt.org). Generated rather than
// a file in public/, so its links follow SITE.url. Built once, served static.
export const dynamic = 'force-static';

export function GET() {
  const body = `# ${SITE.name}

> ${SITE.description} This is his personal portfolio site.

The site is a single continuous, scroll-driven experience rather than a page of stacked sections. It opens on 3D mountain peaks in valley mist under a real-light sky (a short tilt down from the sky on first load), with a day/night toggle (click the sun or moon, or the desk lamp later on). Scrolling flies the camera down a valley onto a desk in a meadow, where a laptop (a foldable phone on portrait screens) runs an operating system of the site's own, built for the site: a menu bar, a dock, windows and control panels, where the projects will be. Past the desk the camera turns to a house on a hill and ends over its pool, where contact will be. Real project, resume and contact content arrives in later releases and will be listed here as it ships.

## Links

- [Portfolio](${SITE.url}): the site itself
- [GitHub](${SITE.github}): code and projects
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
