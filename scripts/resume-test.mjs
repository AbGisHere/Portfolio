// The résumé (app/resume.js): its PDFs are printed from the words the app
// shows, nothing private is in them, and every skill finds something.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { GET } from '../app/llms.txt/route.js';
import { RESUME, RESUME_SKILLS, condensed } from '../app/resume.js';
import { RESUME_PDF, RESUME_SHORT_PDF } from '../app/resumePdf.js';
import { PROJECTS, SITE } from '../app/site.js';
import { SITES } from '../components/mac/browserSites.mjs';
import { resumeHash, resumeHtml } from './lib/resume-html.mjs';

const entries = RESUME.sections.flatMap(s => s.entries);

test("the résumé's PDFs are current (npm run resume-pdf)", () => {
  for (const [pdf, short] of [[RESUME_PDF, false], [RESUME_SHORT_PDF, true]]) {
    assert.ok(existsSync(new URL(`../public/${pdf.file}`, import.meta.url)));
    assert.equal(pdf.hash, resumeHash(short));
  }
});

test('the condensed résumé leaves nothing out but detail', () => {
  const html = resumeHtml('', true).replace(/&amp;/g, '&');
  for (const e of entries) assert.ok(html.includes(e.note ? e.title.split(',')[0] : e.title), e.title);
  assert.equal(condensed().sections.length, RESUME.sections.length);
});

test('the résumé holds no phone number and no address but the public one', () => {
  const html = resumeHtml() + resumeHtml('', true);
  assert.deepEqual([...new Set(html.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g))], ['hello@abgupta.me']);
  assert.ok(!/tel:|\+\s?91|\b\d{5}[\s-]?\d{5}\b/.test(html));
});

test("every skill lights something up, and what an entry says it's built with is in its tech", () => {
  for (const k of RESUME_SKILLS) assert.ok(entries.some(e => e.tech?.includes(k)), k);
  for (const e of entries) for (const k of e.tech || []) assert.ok(RESUME_SKILLS.includes(k), k);
  for (const e of RESUME.sections.filter(s => s.id !== 'skills').flatMap(s => s.entries)) {
    const text = [e.aside, e.line, ...(e.bullets || []), ...[].concat(e.short || [])].join(' ');
    for (const k of RESUME_SKILLS) if (text.includes(k)) assert.ok(e.tech?.includes(k), `${e.title}: ${k}`);
  }
});

test('every project it opens is in the Browser, every link is https', () => {
  for (const l of [...entries, ...entries.flatMap(e => e.links || [])]) if (l.site) assert.ok(SITES.some(s => s.id === l.site), l.site);
  for (const u of [...entries, ...entries.flatMap(e => e.links || []), ...RESUME.links].map(x => x.url).filter(Boolean)) assert.match(u, /^https:/);
});

test('llms.txt carries the whole résumé and every project, and nothing private', async () => {
  const text = await GET().text();
  for (const s of RESUME.sections.filter(s => s.id !== 'education')) {
    for (const e of s.entries) for (const w of [e.title, e.aside, e.line, ...(e.bullets || []), ...(e.links || []).map(l => l.url)]) if (w) assert.ok(text.includes(w), w);
  }
  for (const w of [...PROJECTS, ...SITE.work]) assert.ok(text.includes(w.name.split(/,| \(/)[0]) && (!w.url || text.includes(w.url)), w.name);
  assert.ok(!/undefined|\[object/.test(text));
  assert.deepEqual([...new Set(text.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g))], ['hello@abgupta.me']);
  assert.ok(!/tel:|\+\s?91|\b\d{5}[\s-]?\d{5}\b/.test(text));
});
