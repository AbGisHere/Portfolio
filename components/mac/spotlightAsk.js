import { DEVLOG } from '../../app/devlog';
import { RESUME, RESUME_SKILLS } from '../../app/resume';
import { SITE } from '../../app/site';
import { SITES } from './browserSites.mjs';
import { plain } from './spotlightSearch';
import { workOut } from './spotlightMath';

/**
 * (2026-12-25) What Spotlight says when it's asked something: written here
 * from the résumé's own facts (app/resume.js, app/site.js), so it can't make
 * anything up, and nothing typed leaves the page. What it doesn't know, it
 * says so. An answer: { text: [paragraphs], links: [{ label, open }] }, the
 * `open` as spotlightSearch.js's.
 */
const section = id => RESUME.sections.find(s => s.id === id);
const built = RESUME.sections.filter(s => s.named).flatMap(s => s.entries);
const nameOf = e => e.title.split(',')[0];
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const mail = { label: 'Write to Abhinav', open: ['app', 'mail'] };
const cv = { label: 'Open the résumé', open: ['section', 'education'] };

// Words in a project's name that alone don't mean the project.
const COMMON = new Set(['project', 'product', 'live', 'bot', 'status', 'platform', 'pro', 'the', 'and', 'network', 'response', 'autonomous', 'portal', 'website', 'explorer', 'institutions', 'council', 'mesh', 'marketplace', 'innovation', 'vit']);
const openOf = e => (e.site ? ['project', e.site] : ['entry', e.title]);

const has = (s, w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9+#])`).test(s);

function projectIn(s) {
  for (const e of built) {
    const site = SITES.find(x => x.id === e.site);
    const names = [nameOf(e), site?.title].filter(Boolean).map(plain);
    if (names.some(n => (n.length > 3 ? s.includes(n) : s.trim() === n))) return e;
  }
  return built.find(e => plain(nameOf(e)).split(/[^a-z0-9]+/).some(w => w.length > 2 && !COMMON.has(w) && has(s, w)));
}

// The technologies the résumé names, longest first ("next.js" before "js").
const TECH = [...new Set([...RESUME_SKILLS, ...SITE.skills, 'Supabase', 'Prisma', 'Socket.io', 'Gemini', 'Datadog'])].sort((a, b) => b.length - a.length);
const TECH_ALSO = { nextjs: 'Next.js', next: 'Next.js', reactjs: 'React', node: 'Node.js', nodejs: 'Node.js', ts: 'TypeScript', js: 'JavaScript', tailwind: 'Tailwind CSS', postgres: 'PostgreSQL', mongo: 'MongoDB', dotnet: '.NET' };
function techIn(s) {
  const direct = TECH.find(t => t.length > 1 && has(s, plain(t)));
  if (direct) return direct;
  const also = Object.keys(TECH_ALSO).find(w => has(s, w));
  return also && TECH_ALSO[also];
}
const usedIn = t => built.filter(e => e.tech?.includes(t) || (e.line && has(plain(e.line), plain(t))));

function aboutTech(t) {
  const at = usedIn(t);
  const work = section('experience').entries.filter(e => e.tech?.includes(t));
  const links = [
    RESUME_SKILLS.includes(t) ? { label: `Light up ${t} on the résumé`, open: ['skill', t] } : { label: 'See the skills', open: ['section', 'skills'] },
    ...at.filter(e => e.site).slice(0, 2).map(e => ({ label: nameOf(e), open: openOf(e) })),
  ];
  if (!at.length && !work.length) return { text: [`Yes, ${t} is on Abhinav’s résumé, under skills. None of the projects listed there names it.`], links };
  const text = [];
  if (at.length) text.push(`${at.length === 1 ? 'One project on the résumé uses' : `${at.length} projects on the résumé use`} ${t}: ${list(at.map(nameOf))}.`);
  if (work.length) text.push(`${at.length ? 'It was part of the work' : `Abhinav worked with ${t}`} at ${list(work.map(e => e.title.replace(/\.$/, '')))} too.`);
  return { text, links };
}

const MADE = () => ({ text: ['Abhinav’s portfolio, built by hand in Next.js, React and WebGL. The mountains, the desk and the house are 3D scenes drawn in code, and the laptop’s screen runs this small OS of the site’s own.'], links: [{ label: 'About This Device', open: ['pane', 'machine'] }, { label: 'GitHub', open: ['do', 'github'] }] });

const RULES = [
  // The eggs (EasterEggs.md).
  [/\bare you (siri|alexa|chatgpt|gemini|claude|an? (ai|bot|robot|llm)|real|human)\b|\bwho are you\b|\bwhat are you\b/, () => ({ text: ['No, just a search field with good manners. Every answer here was written by hand from Abhinav’s résumé.'] })],
  [/\bhey siri\b|\bhi siri\b/, () => ({ text: ['Wrong laptop. But go on, ask.'] })],
  [/meaning of life|life,? the universe/, () => ({ text: ['42. The battery agrees, when it gets there.'] })],
  [/\b(open the pod bay doors|sudo|make me a sandwich)\b/, () => ({ text: ['That’s a Terminal sort of question.'], links: [{ label: 'Open Terminal', open: ['app', 'terminal'] }] })],
  [/\b(easter eggs?|secrets?|hidden|ctf)\b/, () => ({ text: ['There are some. Most controls here do one thing more than they should.'], links: [{ label: 'Open Terminal', open: ['app', 'terminal'] }] })],
  // Never on this site.
  [/\b(phone|mobile|whatsapp|telephone)\b|\bhome address\b|\bwhere (exactly )?does .* live\b/, () => ({ text: [`That isn’t shared here. ${SITE.email} reaches Abhinav.`], links: [mail] })],
  [/\b(birthday|born|how old|age)\b/, () => ({ text: ['The Terminal’s calendar knows something about that.'], links: [{ label: 'Open Terminal', open: ['app', 'terminal'] }] })],
  [/\b(salary|ctc|girlfriend|boyfriend|married|religion|caste)\b/, () => ({ text: ['That isn’t something this laptop knows.'] })],
  [
    /\b(contact|reach|email|mail|write to|get in touch|message|talk to)\b/,
    () => ({ text: [`Write to ${SITE.email}, or straight from Mail here. Abhinav is on GitHub and LinkedIn too.`], links: [mail, { label: 'Copy the address', open: ['do', 'address'] }, { label: 'LinkedIn', open: ['do', 'linkedin'] }] }),
  ],
  [
    /\b(hire|hiring|available|availability|open to|looking for|freelance|opportunit\w*)\b/,
    () => ({ text: [`The résumé doesn’t say what Abhinav is open to right now, so it’s best to ask. Graduation is in ${SITE.education.graduates}.`], links: [mail, { label: 'Download the résumé', open: ['do', 'resume'] }] }),
  ],
  [/\b(dev ?log|changelog|blog|notes|bugs?)\b/, () => ({ text: ['There’s a dev log in Notes: how this site was built, layer by layer.'], links: DEVLOG.map(n => ({ label: n.title, open: ['note', n.id] })) })],
  [/\b(resume|cv|curriculum)\b/, () => ({ text: ['It’s in About, with two PDFs: the full one, and one condensed to a page.'], links: [cv, { label: 'Download it', open: ['do', 'resume'] }, { label: 'One page', open: ['do', 'condensed'] }] })],
  [
    /\b(how (was|is|did|do).*(site|portfolio|website|laptop|os|this) .*(built|made|work|build|make)|(built|made|build) (this|the) (site|portfolio|website|os|laptop)|this (site|portfolio|website) )\b|\bwhat is this\b|\bstack of this\b/,
    MADE,
  ],
  [
    /\b(stud(y|ies|ying|ent)|college|university|degree|education|graduat\w*|school|vit|btech|course)\b/,
    () => ({ text: [`${SITE.education.degree} at ${SITE.education.school}, graduating in ${SITE.education.graduates}.`], links: [{ label: 'Education', open: ['section', 'education'] }] }),
  ],
  [
    /\b(intern\w*|experience|work(ed|s|ing)?|job|company|employ\w*|motilal|riise|peak|oswal)\b/,
    () => {
      const x = SITE.experience[0];
      return { text: [`${x.role} at ${x.org}, ${x.where}, ${x.when}.`, x.what], links: [{ label: 'Experience', open: ['section', 'experience'] }] };
    },
  ],
  [
    /\b(award\w*|won|win|wins|prize\w*|hackathon\w*|competition\w*|achievement\w*|medal|recognition)\b/,
    () => ({ text: ['From the résumé:', ...SITE.awards.map(a => `• ${a}`)], links: [{ label: 'Hackathons', open: ['section', 'hackathons'] }, { label: 'Recognition', open: ['section', 'recognition'] }] }),
  ],
  [
    /\b(project\w*|built|build|portfolio|made|apps?|best|favou?rite)\b/,
    () => {
      const live = built.filter(e => e.site);
      return {
        text: [`${built.length} are on the résumé. ${live.length} are live and open in the Browser here: ${list(live.map(nameOf))}.`],
        links: [{ label: 'Projects', open: ['section', 'projects'] }, { label: 'Open the Browser', open: ['app', 'browser'] }],
      };
    },
  ],
  [
    /\b(skill\w*|languages?|stack|tech\w*|tools?|know|good at|frameworks?|code in)\b/,
    () => ({ text: section('skills').entries.map(e => `${e.title}: ${e.line}.`), links: [{ label: 'Skills', open: ['section', 'skills'] }] }),
  ],
  [/\b(where|from|based|live|lives|city|country|hometown)\b/, () => ({ text: [`From ${SITE.home.city}, and studying at ${SITE.education.schoolShort}.`], links: [cv] })],
  [
    /\b(who|about|abhinav|abg|yourself|tell me|introduce)\b/,
    () => ({
      text: [`${SITE.name} (${SITE.alternateName}) is a software engineer from ${SITE.home.city}, studying computer science at ${SITE.education.schoolShort}. Mostly ${SITE.focus}.`, `In ${SITE.experience[0].when}: ${SITE.experience[0].role} at ${SITE.experience[0].org}.`],
      links: [cv, { label: 'Projects', open: ['section', 'projects'] }, mail],
    }),
  ],
  [/^\s*(hi|hey|hello|namaste|yo|sup)\b/, () => ({ text: ['Hello. Ask about Abhinav, the projects, or how this was built.'], links: [{ label: 'Projects', open: ['section', 'projects'] }] })],
  [/\b(thanks|thank you|cheers)\b/, () => ({ text: ['Any time.'] })],
];

export const TRY = ['Who is Abhinav?', 'What was built with Next.js?', 'How was this site made?', 'How do I get in touch?'];

export function answer(question, { duo = false } = {}) {
  const s = ` ${plain(question).replace(/\s+/g, ' ').trim()} `;
  const sum = workOut(question.replace(/^\s*what('?s| is)\s+/i, '').replace(/\?\s*$/, ''));
  if (sum) return { text: [`${sum.of} is ${sum.value}.`], links: [] };
  const rule = RULES.findIndex(([re]) => re.test(s));
  // The eggs, and what's never shared, before anything a name might match.
  if (rule >= 0 && rule < 8) return { links: [], ...RULES[rule][1]() };
  if (/\b(this|the) (site|website|portfolio|laptop|os)\b/.test(s) && /\b(built|made|make|build|work|stack|tech\w*)\b/.test(s)) return MADE();
  const p = projectIn(s);
  if (p) {
    const { line, aside, bullets = [] } = p;
    const site = p.site && SITES.find(x => x.id === p.site);
    return {
      text: [[nameOf(p), aside, line && `Built with ${line}`].filter(Boolean).join('. ') + '.', ...bullets.slice(0, 3).map(b => `• ${b}`)],
      links: [
        site ? { label: 'Open it in the Browser', open: ['project', site.id] } : null,
        { label: 'On the résumé', open: ['entry', p.title] },
      ].filter(Boolean),
    };
  }
  const t = techIn(s);
  if (t) return aboutTech(t);
  if (rule >= 0) return { links: [], ...RULES[rule][1]({ duo }) };
  return { text: ['I don’t know that one. I only know what’s on Abhinav’s résumé and on this site.'], links: [mail], tries: true };
}
