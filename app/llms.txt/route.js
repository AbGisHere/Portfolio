import { RESUME } from '../resume';
import { RESUME_PDF, RESUME_SHORT_PDF } from '../resumePdf';
import { PROJECTS, SITE } from '../site';

// A plain-markdown summary for LLM agents (llmstxt.org). Generated rather than
// a file in public/, so its links follow SITE.url. Built once, served static.
export const dynamic = 'force-static';

// (2026-12-25) The résumé in full, from the same entries as the About app and
// its PDFs. A project in the Browser also gets its blurb there; one that the
// résumé leaves out is listed under "More work", so nothing goes missing.
const urlOf = l => l.url || (l.site && PROJECTS.find(p => p.id === l.site)?.url);
const linked = (label, url) => (url ? `[${label}](${url})` : label);

function entry(e, named) {
  const site = PROJECTS.find(p => p.id === e.site);
  const items = [
    e.aside,
    // Its name in the Browser too, where the résumé calls it something else.
    site && (e.title.includes(site.name) ? site.description : `${site.name}: ${site.description}`),
    e.line && (named ? `Built with ${e.line}` : e.line),
    ...(e.bullets || []),
    ...(e.links || []).map(l => linked(l.label, urlOf(l))),
  ].filter(Boolean);
  return `### ${linked(e.title, urlOf(e))}\n${items.length ? `\n${items.map(i => `- ${i}`).join('\n')}\n` : ''}`;
}

export function GET() {
  // Education is in "About"; the skills are listed once, below.
  const shown = RESUME.sections.filter(s => s.id !== 'education' && s.id !== 'skills');
  const sections = shown.map(s => `## ${s.title}\n\n${s.entries.map(e => entry(e, s.named)).join('\n')}`).join('\n').trimEnd();

  const entries = shown.flatMap(s => s.entries);
  const short = name => name.split(/,| \(/)[0];
  const inResume = w => entries.some(e => (w.id ? e.site === w.id : short(e.title) === short(w.name)));
  const rest = [...PROJECTS.map(p => ({ ...p, what: p.description })), ...SITE.work].filter(w => !inResume(w));
  const more = rest.length ? `## More work\n\n${rest.map(w => `- ${linked(w.name, w.url)}: ${w.what}`).join('\n')}\n\n` : '';

  const groups = RESUME.sections.find(s => s.id === 'skills').entries;
  const listed = groups.map(g => g.line).join(', ');
  const also = SITE.skills.filter(k => !listed.includes(k));
  const skills = [...groups.map(g => `- ${g.title}: ${g.line}`), also.length && `- Graphics: ${also.join(', ')}`].filter(Boolean).join('\n');

  const body = `# ${SITE.name}

> ${SITE.description}

The site is a single continuous, scroll-driven experience rather than a page of stacked sections. It opens on 3D mountain peaks in valley mist under a real-light sky (a short tilt down from the sky on first load), with a day/night toggle (click the sun or moon, click the desk lamp later on, or toggle Dark Mode in the OS Control Centre; the desk lamp can also be dragged). Scrolling glides at a steady pace between four viewpoints — the peaks, the desk, the device screen and the house's pool — with film letterboxing and speed lines on the journeys between them. The camera flies down a valley onto a desk in a meadow, where a laptop (an iPhone Duo on portrait screens) runs an operating system of the site's own, built for the site: a live 3D wallpaper, real glass, a menu bar, the laptop's Dynamic Island, a dock, windows, and Notification and Control Centres. Its About app holds the résumé, with two PDFs to download (in full, and condensed to one page), its Mail app sends a real message to Abhinav, and its Browser opens his deployed projects live. Past the desk the camera turns to a house on a hill and ends over its pool, where contact will be. The dev log arrives in a later release and will be listed here as it ships.

## About

${SITE.name} (${SITE.alternateName}), ${SITE.role.toLowerCase()} from ${SITE.home.city}. ${SITE.education.degree}, ${SITE.education.school}, batch of ${SITE.education.graduates}.

${sections}

${more}## Skills

${skills}

## Links

- [Portfolio](${SITE.url}): the site itself
- [Résumé](${SITE.url}/${RESUME_PDF.file}): in full, PDF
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
