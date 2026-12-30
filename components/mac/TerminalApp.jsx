'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SITE } from '../../app/site';
import { copyText } from './clipStore';
import { HOME, openProject, projectBy, slug } from './homeFolder';
import { ctfTime, eggList, getCtf, keysFound, lampNote, resetCtf, unlock } from './ctfStore';
import { SITES } from './browserSites.mjs';
import { APPS } from './apps';
import { launchApp, setControls } from './appControls';
import { closeApp } from './windowStore';
import { useTheme } from '../ThemeProvider';
import { columns, composing, letters, own, wordsOf, wrap } from './typed';
import styles from './TerminalApp.module.css';

/**
 * (0.6.40) Terminal: a small shell over a home folder made from the site's
 * own facts (app/site.js, browserSites.mjs), so it never says anything the
 * rest of the site doesn't. Real commands (ls, cd, cat, open, history, …),
 * Tab completion, ↑/↓ through history, ⌘K or Ctrl+L to clear; and most of
 * the OS's easter eggs (EasterEggs.md).
 */

const USER = 'abg';
const HOST = 'abgupta';

// ── The home folder ──────────────────────────────────────────────────────


/** The node at a path (`~`, `projects`, `~/projects/x.txt`, `..`). */
function resolve(cwd, arg = '') {
  const parts = [];
  const raw = arg.startsWith('~') ? arg.slice(1) : arg.startsWith('/') ? null : `${cwd}/${arg}`;
  if (raw == null) return { path: arg, missing: true, outside: true };
  for (const p of raw.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') parts.pop();
    else parts.push(p);
  }
  let node = HOME;
  for (const [i, p] of parts.entries()) {
    const dir = node && typeof node === 'object' ? node : null;
    const key = dir && (own(dir, `${p}/`) !== undefined ? `${p}/` : own(dir, p) !== undefined ? p : null);
    if (!key) return { path: parts.join('/'), missing: true };
    node = dir[key];
    if (key.endsWith('/') && i === parts.length - 1) return { path: parts.join('/'), dir: true, node, key };
    if (!key.endsWith('/') && i < parts.length - 1) return { path: parts.join('/'), missing: true };
    if (i === parts.length - 1) return { path: parts.join('/'), file: true, node, key };
  }
  return { path: '', dir: true, node: HOME, key: '' };
}

const show = path => (path ? `~/${path}` : '~');

// ── Commands ────────────────────────────────────────────────────────────

const HELP = [
  'Look around',
  '  ls [dir]        what’s here          cd <dir>      go somewhere',
  '  cat <file>      read a file          tree          everything at once',
  '  grep <word>     search every file    find <name>   find a file',
  '',
  'Do things',
  '  open <thing>    an app (mail, browser), a project, github, linkedin',
  '  copy <file>     to the clipboard     copy email    the address',
  '  hire            say hello by Mail',
  '',
  'The short way',
  '  about · resume · skills · contact · projects · links',
  '',
  'The shell',
  '  man <cmd> · history · !! · !<n> · fetch · uptime · date · echo · clear · exit',
  '',
  'Tab completes, ↑/↓ walks your history, ⌘K clears.',
  'Some commands aren’t listed. That’s on purpose.',
].join('\n');

const FORTUNES = [
  'Every scroll on this site moves one camera. Nothing is a stacked section.',
  'The house on the hill is real geometry, down to the lemons in the bowl.',
  'The mug on the desk holds coffee by day and tea by night.',
  'There are easter eggs all over this OS. You’ve found the Terminal’s.',
  'The battery doesn’t like being clicked seven times in a row.',
  'Some lines read better backwards. rev can help.',
  'Locked files have keys. keys counts yours.',
  'Push the Sound slider hard against its end. Twice.',
  'The Wi-Fi networks in Control Centre are all from the scene.',
  'The windows here are real glass, drawn by the GPU, refracting the wallpaper.',
  'The lamp on the desk is a switch. Drag its head, too.',
  'A bug fixed is a bug that never comes back. Mostly.',
];

const MAN = {
  ls: 'lists a folder. -a shows hidden files.',
  cd: 'changes folder. cd .. goes up, cd alone goes home.',
  cat: 'prints a file.',
  tree: 'shows the whole home folder, nested.',
  grep: 'grep <word> [file]: every line with that word, in every file or one.',
  find: 'find <part of a name>: every file whose path has it.',
  open: 'opens an app, a project in the Browser, GitHub or LinkedIn in a new tab, or a file.',
  copy: 'copy <file> or copy email: onto your clipboard.',
  hire: 'opens Mail, addressed to Abhinav.',
  history: 'every command this session. !! runs the last again, !3 the third.',
  fetch: 'this machine, at a glance.',
};

function allFiles(node = HOME, base = '') {
  const out = [];
  for (const [k, v] of Object.entries(node)) {
    if (k.endsWith('/')) {
      if (v) out.push(...allFiles(v, `${base}${k}`));
    } else if (typeof v === 'string') out.push([`${base}${k}`, { file: true, node: v }]);
  }
  return out;
}

function treeOf(r, depth = 0) {
  if (!r.dir) return r.missing ? 'tree: no such folder' : r.path;
  const lines = depth ? [] : [show(r.path)];
  const walk = (node, pad) => {
    const keys = Object.keys(node);
    keys.forEach((k, i) => {
      const last = i === keys.length - 1;
      lines.push(`${pad}${last ? '└── ' : '├── '}${k}${node[k] === null && k.endsWith('/') ? '  (locked)' : ''}`);
      if (k.endsWith('/') && node[k]) walk(node[k], pad + (last ? '    ' : '│   '));
    });
  };
  walk(r.node, '');
  return lines.join('\n');
}

const APP_ALIASES = { files: 'finder', finder: 'finder', safari: 'browser', browser: 'browser', mail: 'mail', notes: 'notes', photos: 'photos', settings: 'settings', about: 'about', terminal: 'terminal' };

const COMMANDS = [
  'tree', 'grep', 'find', 'copy', 'links', 'hire', 'man', 'fetch', 'uptime', 'fortune', 'help', 'ls', 'cd', 'cat', 'pwd', 'open', 'about', 'resume', 'skills', 'contact', 'projects',
  'whoami', 'date', 'echo', 'history', 'clear', 'exit', 'uname', 'keys', 'unlock', 'rev', 'base64', 'cal',
];

/** Runs one line: returns { out, err, clear, cwd }. */
function run(line, ctx) {
  const [typed = '', ...args] = wordsOf(line);
  const cmd = typed.toLowerCase(); // a phone's keyboard starts a line with a capital
  const arg = args.join(' ');
  const { cwd } = ctx;
  const cat = name => {
    // (0.6.46) The CTF (ctfStore.js): the lamp's note, and secrets/ once unlocked.
    if (/(^|\/)\.lamp-was-here$/.test(name)) {
      return { later: lampNote().then(text => ({ out: text || 'the lamp was here.\n(it left nothing behind. not yet.)' })) };
    }
    if (/(^|\/)secrets\/you-got-in\.txt$/.test(name) && getCtf().reward) {
      const c = getCtf();
      return { out: `${c.reward.secret}\n\ntime: ${ctfTime(c)}` };
    }
    const r = resolve(cwd, name);
    if (r.missing) return { err: `cat: ${name}: No such file or directory` };
    if (r.dir) return { err: `cat: ${name}: Is a directory` };
    if (r.key === 'EasterEggs.md') {
      const c = getCtf();
      if (c.reward) return { out: eggList(c.reward) };
      return { out: `cat: EasterEggs.md: Locked. ${keysFound(c)} of 4 keys found (try: keys).\nThe list stays with the developer, unless you find the keys. Start with the battery.` };
    }
    return { out: r.node };
  };

  switch (cmd) {
    case '':
      return {};
    case 'help':
      return { out: HELP };
    case 'man':
      if (!arg) return { out: HELP };
      return own(MAN, arg) ? { out: `${arg}: ${MAN[arg]}` } : { err: `man: no entry for ${arg}. (Some things are better found than read about.)` };
    case 'ls': {
      const all = args.includes('-a') || args.includes('-la') || args.includes('-al');
      const target = args.find(a => !a.startsWith('-')) || '';
      const r = resolve(cwd, target);
      if (r.missing) return { err: `ls: ${target}: No such file or directory` };
      if ((r.key === 'secrets/' || (r.dir && r.node === null)) && getCtf().reward) return { out: 'you-got-in.txt' };
      if (r.key === 'secrets/' || (r.dir && r.node === null)) return { err: `ls: ${target || 'secrets'}: Permission denied\nSome things stay hidden. (sudo won’t help. Promise.)` };
      if (r.file) return { out: target };
      const names = Object.keys(r.node);
      return { out: (all ? ['.', '..', '.lamp-was-here', ...names] : names).join('    ') };
    }
    case 'cd': {
      if (!arg || arg === '~') return { cwd: '' };
      const r = resolve(cwd, arg);
      if (r.missing) return { err: `cd: no such file or directory: ${arg}` };
      if (r.file) return { err: `cd: not a directory: ${arg}` };
      if (r.key === 'secrets/') return { err: 'cd: permission denied: secrets' };
      return { cwd: r.path };
    }
    case 'pwd':
      return { out: `/Users/${USER}${cwd ? `/${cwd}` : ''}` };
    case 'cat':
      if (!arg) return { err: 'cat: which file? (ls shows them)' };
      return cat(arg);
    case 'about':
      return cat('~/about.txt');
    case 'resume':
      return cat('~/resume.txt');
    case 'skills':
      return cat('~/skills.txt');
    case 'contact':
      return cat('~/contact.txt');
    case 'projects':
      return { out: Object.values(HOME['projects/']).map(t => {
        const [title, blurb] = t.split('\n');
        return `${title.padEnd(16)} ${blurb}`;
      }).join('\n') + '\n\nopen <name> to see one live.' };
    case 'open': {
      if (!arg) return { err: 'open: what? An app (mail, browser), a project, or a file.' };
      const name = arg.toLowerCase();
      const app = own(APP_ALIASES, name);
      if (app === 'terminal') return { out: 'You’re already here.' };
      const ext = own({ github: SITE.github, linkedin: SITE.linkedin }, name);
      if (ext) {
        window.open(ext, '_blank', 'noopener,noreferrer');
        return { out: `Opening ${ext} in a new tab…` };
      }
      if (app) {
        launchApp(app);
        return { out: `Opening ${APPS[app].name}…` };
      }
      const site = projectBy(arg) || SITES.find(s => s.id === name);
      if (site) {
        openProject(site.id);
        return { out: `Opening ${site.title} in the Browser…` };
      }
      const r = resolve(cwd, arg);
      if (r.file) return cat(arg);
      return { err: `open: ${arg}: nothing by that name. Try: projects` };
    }
    case 'whoami':
      return { out: `${USER}: a visitor, as far as this shell knows. Welcome.` };
    case 'date': {
      const d = new Date();
      // The owner's birthday (EasterEggs.md: the clock's egg, here too).
      const cake = d.getMonth() === 8 && d.getDate() === 5 ? '\nAnd today’s Abhinav’s birthday. 🎂' : '';
      return { out: d.toString() + cake };
    }
    case 'echo':
      return { out: arg };
    case 'history':
      return { out: ctx.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n') };
    case 'uname':
      return { out: args.includes('-a') ? `${HOST} 0.6 (the OS on the desk's laptop) WebGL2 GLSL-ES-3.00` : HOST };
    case 'clear':
      return { clear: true };
    case 'exit':
    case 'logout':
      return { exit: true };

    // ── Eggs (EasterEggs.md) ──
    case 'sudo':
      if (/^rm\s+-rf?\s+\/?/.test(arg)) return { err: 'Not today. The house on the hill took weeks.' };
      return { err: `${USER} is not in the sudoers file. This incident will be reported.\n(To the desk lamp. It’s seen worse.)` };
    case 'rm':
      if (/-r/.test(arg)) return { err: 'rm: refusing. Everything here was built by hand.' };
      return { err: `rm: ${arg || 'what'}: read-only. Like a good portfolio.` };
    case 'vim':
    case 'vi':
    case 'nano':
    case 'emacs':
      return { out: `${cmd}: no editors here, so nobody gets stuck. (:q works anyway.)` };
    case ':q':
    case ':wq':
      return { out: 'You were never in vim. You’re free.' };
    case 'lights':
    case 'theme':
      ctx.toggleTheme();
      return { out: ctx.theme === 'night' ? 'Morning, then.' : 'Lights down.' };
    case 'coffee':
    case 'tea':
      return { out: 'The mug on the desk is already full. Check it: coffee by day, tea by night.' };
    case 'hello':
    case 'hi':
      return { out: 'Hi! Type help, or open mail to say it properly.' };
    case 'make':
      return { err: arg === 'me a sandwich' ? 'What? Make it yourself.' : `make: *** No rule to make target '${arg || 'all'}'.` };
    case 'git':
      return args[0] === 'blame' ? { out: `Every line: ${SITE.alternateName}.` } : { out: `See it all: ${SITE.github}` };
    case 'npm':
      return { out: 'added 0 packages, and audited 1 portfolio in 0.6s\n\nfound 0 vulnerabilities' };
    case 'tree':
      return { out: treeOf(resolve(cwd, arg)) };
    case 'grep': {
      const [word, file] = args;
      if (!word) return { err: 'grep: what for? e.g. grep react' };
      const files = file ? [[file, resolve(cwd, file)]] : allFiles();
      const hits = [];
      for (const [name, r] of files) {
        if (!r.file || typeof r.node !== 'string') continue;
        for (const ln of r.node.split('\n')) if (ln.toLowerCase().includes(word.toLowerCase())) hits.push(`${name}: ${ln.trim()}`);
      }
      return hits.length ? { out: hits.join('\n') } : { err: `grep: nothing matches “${word}”` };
    }
    case 'find': {
      const hits = allFiles().map(([n]) => n).filter(n => !arg || n.toLowerCase().includes(arg.toLowerCase()));
      return hits.length ? { out: hits.join('\n') } : { err: `find: no file named like “${arg}”` };
    }
    case 'copy':
    case 'pbcopy': {
      if (!arg) return { err: 'copy: what? A file (copy contact.txt) or email.' };
      const text = arg === 'email' ? SITE.email : (() => {
        const r = resolve(cwd, arg);
        return r.file && typeof r.node === 'string' ? r.node : null;
      })();
      if (text == null) return { err: `copy: ${arg}: nothing to copy` };
      copyText(text);
      return { out: arg === 'email' ? `Copied ${SITE.email}.` : `Copied ${arg} to the clipboard.` };
    }
    case 'links':
    case 'socials':
      return { out: [`github     ${SITE.github}`, `linkedin   ${SITE.linkedin}`, `email      ${SITE.email}`, '', 'open github · open linkedin · copy email'].join('\n') };
    case 'fetch':
    case 'neofetch': {
      const up = Math.round(performance.now() / 1000);
      const art = ['   ▄▀▀▄   ', '  █ ▄▄ █  ', '  █▀  ▀█  ', '  ▀    ▀  '];
      const info = [
        `${USER}@${HOST}`,
        `os       ${HOST} OS 0.6, on a ${ctx.duo ? 'phone, folded open' : 'laptop on a desk'}`,
        `shell    zsh (or close enough)`,
        `theme    ${ctx.theme === 'night' ? 'night: black and gold' : 'day: white and gold'}`,
        `screen   ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`,
        `uptime   ${up < 60 ? `${up} s` : `${Math.floor(up / 60)} min`} on this page`,
        `built    by hand: ${SITE.focus}`,
      ];
      return { out: info.map((l, i) => `${art[i] ?? ' '.repeat(10)} ${l}`).join('\n') };
    }
    case 'uptime': {
      const up = Math.round(performance.now() / 1000);
      return { out: `up ${up < 60 ? `${up} s` : `${Math.floor(up / 60)} min ${up % 60} s`} on this page, 1 user (you)` };
    }
    // (0.6.46) The CTF's tools and its door.
    case 'keys': {
      if (arg === '--reset') {
        resetCtf();
        return { out: 'Keys forgotten. The battery is waiting.' };
      }
      const c = getCtf();
      const row = c.keys.map(k => (k ? '■' : '□')).join(' ');
      if (c.reward) return { out: `[${row}]  unlocked in ${ctfTime(c)}. cat EasterEggs.md · ls secrets` };
      const got = c.keys.map((k, i) => (k ? `  key ${i + 1}: ${k}` : null)).filter(Boolean);
      return { out: [`[${row}]  ${keysFound(c)} of 4`, ...got, keysFound(c) === 4 ? '\nAll four. Run: unlock <key1> <key2> <key3> <key4>' : ''].filter(s => s !== '').join('\n') };
    }
    case 'unlock': {
      if (args.length !== 4) return { err: 'unlock: four keys, in order: unlock <key1> <key2> <key3> <key4>' };
      return {
        later: unlock(args).then(r =>
          r ? { out: `Unlocked. ${ctfTime(getCtf())} from the first key.\n\ncat EasterEggs.md · ls secrets · cat secrets/you-got-in.txt` } : { err: 'unlock: wrong keys. (keys shows the ones you have.)' },
        ),
      };
    }
    // (0.6.46) A month, as cal prints it; the owner's birthday marked (the CTF's PIN clue).
    case 'cal': {
      const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
      const now = new Date();
      const a = (args[0] || '').toLowerCase();
      let m = now.getMonth();
      if (a) {
        const byName = MONTHS.findIndex(n => n.startsWith(a.slice(0, 3)));
        const byNum = Number(a) - 1;
        m = byName >= 0 ? byName : Number.isInteger(byNum) && byNum >= 0 && byNum < 12 ? byNum : -1;
        if (m < 0) return { err: `cal: ${args[0]}: not a month (try: cal september)` };
      }
      const y = now.getFullYear();
      const first = new Date(y, m, 1).getDay();
      const days = new Date(y, m + 1, 0).getDate();
      const title = `${MONTHS[m][0].toUpperCase()}${MONTHS[m].slice(1)} ${y}`;
      const rows = [title.padStart(Math.floor((20 + title.length) / 2)), 'Su Mo Tu We Th Fr Sa'];
      let row = '   '.repeat(first);
      for (let d = 1; d <= days; d++) {
        row += `${String(d).padStart(2)} `;
        if ((first + d) % 7 === 0 || d === days) {
          rows.push(row.trimEnd());
          row = '';
        }
      }
      if (m === 8) rows.push('', ' 5  🎂 the developer’s birthday');
      else if (m === now.getMonth() && !a) rows.push('', `today: ${now.getDate()}`);
      return { out: rows.join('\n') };
    }
    case 'rev':
      if (!arg) return { err: 'rev: some text to reverse' };
      return { out: letters(arg).reverse().join('') };
    case 'base64': {
      const decode = args[0] === '-d' || args[0] === '--decode';
      const text = (decode ? args.slice(1) : args).join(' ');
      if (!text) return { err: 'base64: some text (base64 -d <text> decodes)' };
      try {
        if (!decode) return { out: btoa(unescape(encodeURIComponent(text))) };
        return { out: decodeURIComponent(escape(atob(text.replace(/\s+/g, '')))) };
      } catch {
        return { err: 'base64: invalid input' };
      }
    }
    case 'fortune':
      return { out: FORTUNES[Math.floor(Math.random() * FORTUNES.length)] };
    case 'ping':
      return { out: [`PING ${arg || 'abgupta.me'}: 56 data bytes`, ...[0, 1, 2].map(i => `64 bytes from the desk: icmp_seq=${i} time=0.${6 + i} ms`), '', '3 packets sent, 3 received. The lamp answered every one.'].join('\n') };
    case 'weather':
      return { out: ctx.theme === 'night' ? 'Clear and moonlit over the hills. The lamp’s on; the fireflies are out.' : 'Golden over the hills, a light wind in the meadow. Good day for a walk to the house.' };
    case 'touch':
      return arg === 'grass' ? { out: 'Done. It’s just outside the laptop. Scroll a little and look.' } : { out: '' };
    case 'cowsay':
    case 'lampsay': {
      const said = wrap(arg || 'moo? I’m a lamp.', 32);
      const wide = Math.max(...said.map(columns));
      const bar = '─'.repeat(wide + 2);
      return { out: [`╭${bar}╮`, ...said.map(l => `│ ${l}${' '.repeat(wide - columns(l))} │`), `╰${bar}╯`, '      \\', '       \\   ___', '          /   \\', '         /_____\\', '            |', '            |', '         ___|___'].join('\n') };
    }
    case 'hire':
    case 'hire-me':
      launchApp('mail');
      return { out: 'Good call. Opening Mail…' };
    case 'hack':
      return { out: 'Bypassing the firewall… ████████████ 100%\nAccess granted. To the same portfolio, with the same content. Hi.' };
    case 'ssh':
      return { err: `ssh: connect to host ${arg || 'anywhere'}: refused. This is the only machine on the desk.` };
    case 'shutdown':
    case 'reboot':
    case 'halt':
      return { err: `${cmd}: the lid stays open while you’re here.` };
    case 'xyzzy':
      return { out: 'Nothing happens.' };
    case '42':
    case 'answer':
      return { out: '42. Now, what was the question?' };
    case 'konami':
      return { out: '↑ ↑ ↓ ↓ ← → ← → B A. Not here, though: try it on the desktop.' };
    case 'up':
      return { out: args.join(' ').startsWith('up down down') ? 'Close. Use the arrow keys, outside the Terminal.' : 'up: you’re already at the top of the shell.' };
    case 'brew':
      return { out: args[0] === 'install' ? `${args[1] || 'coffee'}: already installed. It’s in the mug on the desk.` : 'brew: did you mean: open brew-and-bites' };
    case 'exit!':
      return { out: 'Nice try.' };
    default:
      return { err: `zsh: command not found: ${cmd}\nhelp lists what’s here.` };
  }
}

/** Tab: the longest completion of the last word, and the choices if several. */
function complete(line, cwd) {
  const words = line.split(/\s+/);
  const last = words[words.length - 1];
  let options;
  if (words.length === 1) options = COMMANDS;
  else {
    const slash = last.lastIndexOf('/');
    const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
    const r = resolve(cwd, dirPart || '.');
    const names = r.dir && r.node ? Object.keys(r.node) : [];
    const pool = words[0] === 'open' && !dirPart
      ? [...names, ...Object.keys(APP_ALIASES), ...SITES.filter(s => s.url).map(s => slug(s.title))]
      : names;
    options = [...new Set(pool)].map(n => dirPart + n);
  }
  const hits = options.filter(o => o.startsWith(last));
  if (!hits.length) return { line };
  let common = hits[0];
  for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
  const done = hits.length === 1 && !common.endsWith('/') ? `${common} ` : common;
  return { line: [...words.slice(0, -1), done].join(' '), choices: hits.length > 1 ? hits : null };
}

function Prompt({ dir }) {
  return (
    <span className={styles.prompt} aria-hidden="true">
      <span className={styles.who}>
        {USER}@{HOST}
      </span>{' '}
      <span className={styles.dir}>{show(dir)}</span> %{' '}
    </span>
  );
}

const Scrollback = memo(function Scrollback({ lines }) {
  return lines.map(l => (
    <pre key={l.id} className={styles.line} data-kind={l.kind}>
      {l.kind === 'cmd' && <Prompt dir={l.cwd} />}
      {l.text}
    </pre>
  ));
});

// ── The app ─────────────────────────────────────────────────────────────

const WELCOME = () => `Last login: ${new Date().toDateString()} on ttys000\nWelcome to ${SITE.alternateName}’s shell. Type help to look around.`;

export default memo(function TerminalApp() {
  const { theme, toggle } = useTheme();
  const [lines, setLines] = useState(() => [{ id: 0, kind: 'out', text: WELCOME() }]);
  const [cwd, setCwd] = useState('');
  const [input, setInput] = useState('');
  const history = useRef([]);
  const at = useRef(-1);
  // What was being typed, for ↓ to come back to.
  const draft = useRef('');
  const nextId = useRef(1);
  const scroller = useRef(null);
  const field = useRef(null);

  const push = useCallback(items => {
    setLines(ls => [...ls, ...items.map(it => ({ ...it, id: nextId.current++ }))].slice(-400));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const submit = line => {
    let text = line;
    const prompt = { kind: 'cmd', cwd, text };
    if (text.trim()) {
      history.current = [...history.current, text].slice(-100);
    }
    at.current = -1;
    // !! and !n: a command from history again.
    const bang = text.trim().match(/^!(!|\d+)$/);
    if (bang) {
      const h = history.current.slice(0, -1);
      const again = bang[1] === '!' ? h[h.length - 1] : h[Number(bang[1]) - 1];
      history.current = history.current.slice(0, -1);
      if (!again) {
        push([prompt, { kind: 'err', text: `zsh: event not found: ${text.trim()}` }]);
        setInput('');
        return;
      }
      history.current = [...history.current, again];
      text = again;
    }
    const res0 = run(text, { cwd, history: history.current, theme, toggleTheme: toggle, duo: Boolean(field.current?.closest('[data-duo]')) });
    // A command that answers later (the CTF's crypto): its prompt now, its output once it's in.
    if (res0.later) {
      push([prompt]);
      setInput('');
      res0.later.then(r => push([r.err ? { kind: 'err', text: r.err } : { kind: 'out', text: r.out }]));
      return;
    }
    const res = res0;
    if (res.clear) {
      clear();
    } else {
      const items = [prompt];
      if (res.out) items.push({ kind: 'out', text: res.out });
      if (res.err) items.push({ kind: 'err', text: res.err });
      push(items);
    }
    if (res.cwd !== undefined) setCwd(res.cwd);
    if (res.exit) closeApp('terminal');
    setInput('');
  };

  const tab = () => {
    const { line, choices } = complete(input, cwd);
    setInput(line);
    if (choices) push([{ kind: 'cmd', cwd, text: input }, { kind: 'out', text: choices.map(c => c.split('/').pop()).join('    ') }]);
  };
  const recall = by => {
    const h = history.current;
    if (at.current === -1) {
      if (by > 0 || !h.length) return;
      draft.current = input;
    }
    const i = at.current === -1 ? h.length - 1 : Math.max(0, at.current + by);
    at.current = i < h.length ? i : -1;
    setInput(i < h.length ? h[i] : draft.current);
  };
  const stop = () => {
    push([{ kind: 'cmd', cwd, text: `${input}^C` }]);
    setInput('');
  };
  const type = c => {
    const f = field.current;
    const caret = f.selectionStart + c.length;
    flushSync(() => setInput(input.slice(0, f.selectionStart) + c + input.slice(f.selectionEnd)));
    f.setSelectionRange(caret, caret);
  };
  // The keys a phone's keyboard hasn't got, or keeps two layers down.
  const KEYS = [
    ['tab', 'Complete', tab],
    ['↑', 'Earlier command', () => recall(-1)],
    ['↓', 'Later command', () => recall(1)],
    ['^C', 'Cancel the line', stop],
    ...['/', '-', '~', '.'].map(c => [c, c, () => type(c)]),
  ];

  const onKey = e => {
    if (composing(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      // (0.6.81) The field's own text: a return right behind the last letter can
      // come before `input` has it.
      submit(e.currentTarget.value);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      tab();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!history.current.length) return;
      e.preventDefault();
      recall(e.key === 'ArrowUp' ? -1 : 1);
    } else if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === 'l' && e.ctrlKey)) {
      e.preventDefault();
      clear();
    } else if (e.key === 'u' && e.ctrlKey) {
      e.preventDefault();
      setInput('');
    } else if (e.key === 'c' && e.ctrlKey) {
      // With some of the line selected, it's a PC's Copy.
      if (field.current.selectionEnd > field.current.selectionStart) return;
      e.preventDefault();
      stop();
    }
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Its menus (appMenus.js): Shell, Edit, View.
  useEffect(() => {
    setControls('terminal', {
      clear,
      run: text => submit(text),
      focus: () => field.current?.focus({ preventScroll: true }),
      copyAll: () => copyText(scroller.current?.innerText || ''),
    });
  });
  useEffect(() => () => setControls('terminal', null), []);

  // Opened with a mouse there's a real keyboard, so it's ready to type in. A
  // finger's tap would bring a phone's keyboard up over the welcome.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) field.current?.focus({ preventScroll: true });
  }, []);

  const copySelection = () => {
    const f = field.current;
    let text = '';
    if (f && document.activeElement === f && f.selectionEnd > f.selectionStart) {
      text = f.value.slice(f.selectionStart, f.selectionEnd);
    } else {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && scroller.current?.contains(sel.anchorNode) && scroller.current.contains(sel.focusNode)) {
        text = sel.toString();
      }
    }
    if (text.trim()) copyText(text);
  };

  return (
    // A click anywhere but on selected text puts the caret back in the line.
    // Text selected in the Terminal is copied as it's let go, as in a
    // terminal's copy-on-select (the output, or part of the typed line).
    <div
      className={styles.term}
      onPointerUp={copySelection}
      onClick={() => {
        if (!window.getSelection()?.toString()) field.current?.focus({ preventScroll: true });
      }}
    >
      <div ref={scroller} className={styles.scroll} role="log" aria-live="polite" aria-label="Terminal output">
        <Scrollback lines={lines} />
        <label className={styles.inputLine}>
          <Prompt dir={cwd} />
          <input
            ref={field}
            className={styles.input}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKey}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-label={`Command, in ${show(cwd)}`}
          />
        </label>
      </div>
      <div className={styles.keys} role="toolbar" aria-label="Terminal keys">
        {KEYS.map(([label, name, run]) => (
          <button
            key={label}
            type="button"
            tabIndex={-1}
            aria-label={name}
            // The line keeps the focus, or the keyboard would go.
            onPointerDown={e => e.preventDefault()}
            onMouseDown={e => e.preventDefault()}
            onClick={e => {
              e.stopPropagation();
              run();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
});
