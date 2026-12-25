/**
 * Spotlight (components/mac/spotlight*.js): what a search finds first, its
 * sums and conversions, and that its answers keep to the résumé's facts.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { RESUME } from '../app/resume.js';
import { SITE } from '../app/site.js';
import { answer, TRY } from '../components/mac/spotlightAsk.js';
import { calc, workOut } from '../components/mac/spotlightMath.js';
import { actionItems, buildIndex, find, isQuestion } from '../components/mac/spotlightSearch.js';

const NAMES = { finder: 'Finder', about: 'About', mail: 'Mail', notes: 'Notes', terminal: 'Terminal', browser: 'Browser', photos: 'Photos', settings: 'Settings' };
const apps = Object.fromEntries(Object.entries(NAMES).map(([id, name]) => [id, { name, title: name, note: '' }]));
const items = [...buildIndex({ apps, dock: Object.keys(NAMES) }), ...actionItems({ night: true, wifi: true, windows: 2 })];
const top = (q, o) => find(items, q, o)[0]?.title;

test('spotlight: the obvious thing comes first', () => {
  const first = {
    term: 'Terminal', set: 'Settings', bro: 'Browser', gul: 'Gullak', gridcalc: 'GridCalc', dark: 'Turn Dark Mode Off', dm: 'Turn Dark Mode Off',
    wifi: 'Wi-Fi', 'wi-fi': 'Wi-Fi', cv: 'Download Résumé', gh: 'Open GitHub in a New Tab', 'next.js': 'Next.js', cashflow: 'CashFlow 5.0', wallpaper: 'Appearance', 'close all': 'Close All 2 Windows', gclc: 'GridCalc',
  };
  for (const [q, title] of Object.entries(first)) {
    if (q === 'wifi') assert.ok(find(items, q).slice(0, 3).some(i => i.open[0] === 'do' || i.title === 'Wi-Fi'), q);
    else assert.equal(top(q), title, q);
  }
  assert.ok(find(items, 'resume').length > 3, 'accents are optional');
  assert.equal(find(items, 'zzqx').length, 0);
});

test('spotlight: a category or an app holds only its own', () => {
  assert.ok(find(items, '', { mode: 'apps' }).every(i => i.kind === 'app'));
  assert.ok(find(items, '', { mode: 'actions' }).every(i => i.kind === 'action'));
  assert.ok(find(items, 'next', { scope: 'browser' }).every(i => i.open[0] === 'project'));
  assert.equal(new Set(items.map(i => i.id)).size, items.length, 'ids are unique');
});

test('spotlight: sums and conversions', () => {
  const sums = { '15% of 85': '12.75', '120 × 1.08': '129.6', '√144': '12', '2^3^2': '512', '-3^2': '-9', '(1+2)*3': '9', '1,200 + 5': '1,205', '10/4 =': '2.5', '0.1+0.2': '0.3', '32°F in Celsius': '0 °C', '5 miles in km': '8.04672 km', '6 feet to cm': '182.88 cm', '2 hours in minutes': '120 min' };
  for (const [q, v] of Object.entries(sums)) assert.equal(workOut(q)?.value, v, q);
  for (const q of ['next.js', '5', '2 +', '(1+2', '1/0', 'cashflow 5.0', '5 miles in kg', 'top 10']) assert.equal(workOut(q), null, q);
  assert.equal(calc('constructor'), null);
});

test('spotlight: answers come from the résumé, and never what is private', () => {
  const says = (q, re) => assert.match(answer(q).text.join('\n'), re, q);
  says('Who is Abhinav?', /software engineer from Mumbai/);
  says('What was built with Next.js?', /GridCalc/);
  says('What did they build with redis', /CashFlow/);
  says('Tell me about CashFlow', /event-sourced ledger/);
  says('what is gridcalc', /spreadsheet engine/);
  says('how was this site made?', /WebGL/);
  says('where did he intern', /Motilal Oswal/);
  says('where does Abhinav study?', /Vellore/);
  says('what awards have they won', /Quizierra/);
  says('how do I get in touch?', new RegExp(SITE.email));
  says('what is their phone number', /isn’t shared/);
  says('what is 15% of 85?', /12\.75/);
  says('what is the capital of France', /don’t know/);
  for (const q of TRY) assert.ok(!answer(q).tries, `${q} has an answer`);
  assert.ok(isQuestion('who is Abhinav') && isQuestion('gridcalc?') && !isQuestion('terminal') && !isQuestion('what'));
});

test('spotlight: every link in an answer leads somewhere', () => {
  const sections = new Set(RESUME.sections.map(s => s.id));
  const titles = new Set(RESUME.sections.flatMap(s => s.entries.map(e => e.title)));
  for (const q of [...TRY, 'gullak', 'cashflow', 'python', 'docker', 'awards', 'skills', 'hello', 'hire', 'resume', 'intern', 'secrets', 'phone']) {
    for (const { open: [what, arg] } of answer(q).links ?? []) {
      if (what === 'section') assert.ok(sections.has(arg), `${q}: ${arg}`);
      if (what === 'entry') assert.ok(titles.has(arg), `${q}: ${arg}`);
      if (what === 'app') assert.ok(NAMES[arg], `${q}: ${arg}`);
    }
  }
});
