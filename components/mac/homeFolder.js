import { SITE } from '../../app/site';
import { SITES } from './browserSites.mjs';
import { getControls, launchApp } from './appControls';

/**
 * The home folder the Terminal and the Finder both show (0.6.40, shared
 * from 0.6.46), made from the site's own facts (app/site.js,
 * browserSites.mjs), so neither says anything the rest of the site doesn't.
 * A folder is an object (keys ending in `/` are folders), a file a string,
 * and `null` a locked item (an egg).
 */

export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const wrapList = (items, per = 4) => {
  const rows = [];
  for (let i = 0; i < items.length; i += per) rows.push(`  ${items.slice(i, i + per).join(', ')}`);
  return rows.join('\n');
};

function buildHome() {
  const ed = SITE.education;
  const about = [
    `${SITE.name} (${SITE.alternateName})`,
    `${SITE.role} from ${SITE.home.city}.`,
    `${ed.degree}`,
    `${ed.school}, graduating ${ed.graduates}.`,
    '',
    `Works in ${SITE.focus}. This site, and the OS on its laptop, are built by hand.`,
    '',
    'Try: cat resume.txt · ls projects · open mail',
  ].join('\n');
  const resume = [
    'EXPERIENCE',
    ...SITE.experience.map(x => `  ${x.role}\n  ${x.org}, ${x.where} · ${x.when}\n  ${x.what}`),
    '',
    'EDUCATION',
    `  ${ed.degree}\n  ${ed.school} · graduating ${ed.graduates}`,
    '',
    'MORE WORK',
    ...SITE.work.map(w => `  ${w.name}${w.url ? ` (${w.url})` : ''}\n  ${w.what}`),
    '',
    'AWARDS',
    ...SITE.awards.map(a => `  · ${a}`),
  ].join('\n');
  const contact = [
    `Email     ${SITE.email}   (or: open mail)`,
    `GitHub    ${SITE.github}`,
    `LinkedIn  ${SITE.linkedin}`,
  ].join('\n');
  const projects = {};
  for (const s of SITES) {
    if (!s.url) continue;
    projects[`${slug(s.title)}.txt`] = `${s.title}\n${s.blurb}\n${s.url}\n\nopen ${slug(s.title)}  (in the Browser)`;
  }
  return {
    'about.txt': about,
    'resume.txt': resume,
    'skills.txt': wrapList(SITE.skills, 6),
    'contact.txt': contact,
    'projects/': projects,
    'secrets/': null, // locked (an egg)
    'EasterEggs.md': null, // an egg
  };
}

export const HOME = buildHome();

/** Opens a project in the Browser, waiting for it to be up. */
export function openProject(id) {
  launchApp('browser');
  let tries = 0;
  const go = () => {
    const b = getControls('browser');
    if (b) return void b.open(id);
    if ((tries += 1) < 120) requestAnimationFrame(go);
  };
  go();
}

export const projectBy = name => {
  const n = slug(name.replace(/\.txt$/, ''));
  return SITES.find(s => s.url && (slug(s.title) === n || s.id === n));
};

