import { RESUME_PDF, RESUME_SHORT_PDF } from '../resumePdf';
import { PROJECTS, SITE } from '../site';

// A plain-markdown summary for LLM agents (llmstxt.org). Generated rather than
// a file in public/, so its links follow SITE.url. Built once, served static.
export const dynamic = 'force-static';

export function GET() {
  const body = `# ${SITE.name}

> ${SITE.description}

The site is a single continuous, scroll-driven experience rather than a page of stacked sections. It opens on 3D mountain peaks in valley mist under a real-light sky (a short tilt down from the sky on first load), with a day/night toggle (click the sun or moon, click the desk lamp later on, or toggle Dark Mode in the OS Control Centre; the desk lamp can also be dragged). Scrolling glides at a steady pace between four viewpoints — the peaks, the desk, the device screen and the house's pool — with film letterboxing and speed lines on the journeys between them. The camera flies down a valley onto a desk in a meadow, where a laptop (an iPhone Duo on portrait screens) runs an operating system of the site's own, built for the site: a live 3D wallpaper, real glass, a menu bar, the laptop's Dynamic Island, a dock, windows, and Notification and Control Centres. Its About app holds the résumé, with a PDF to download, its Mail app sends a real message to Abhinav, and its Browser opens his deployed projects live. Past the desk the camera turns to a house on a hill and ends over its pool, where contact will be. The dev log arrives in a later release and will be listed here as it ships.

## About

${SITE.name} (${SITE.alternateName}), ${SITE.role.toLowerCase()} from ${SITE.home.city}. ${SITE.education.degree}, ${SITE.education.school}, batch of ${SITE.education.graduates}.

## Experience

${SITE.experience.map(e => `- ${e.role}, ${e.org}, ${e.where} (${e.when}): ${e.what}`).join('\n')}

## Projects

${PROJECTS.map(p => `- [${p.name}](${p.url}): ${p.description}`).join('\n')}

## More work

${SITE.work.map(w => `- ${w.url ? `[${w.name}](${w.url})` : w.name}: ${w.what}`).join('\n')}

## Hackathons and awards

${SITE.awards.map(a => `- ${a}`).join('\n')}

## Skills

${SITE.skills.join(', ')}

## Links

- [Portfolio](${SITE.url}): the site itself
- [Résumé](${SITE.url}/${RESUME_PDF.file}): PDF
- [Condensed résumé](${SITE.url}/${RESUME_SHORT_PDF.file}): one page, PDF
- [GitHub](${SITE.github}): code and projects
- [LinkedIn](${SITE.linkedin})
- [Email](mailto:${SITE.email}): ${SITE.email}

## Rights

${SITE.copyright} The site's code, design, artwork and writing may be read, summarised and quoted with a link back, but not copied, reused or adapted.
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
