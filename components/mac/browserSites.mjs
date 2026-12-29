/**
 * (0.6.26) What the OS's Browser opens: its favourites, start page and
 * bookmarks bar. Also read by next.config.mjs, which allows exactly these
 * origins to be framed (CSP frame-src), so keep it plain data.
 *
 * Each site: id, title, url (null: not deployed yet, shows "coming soon"),
 * icon (the site's own favicon, copied into public/browser/: the CSP
 * serves images from 'self' only), blurb, line (the blurb in a few words, for
 * its card on the start page, over its picture: scripts/browser-previews.mjs),
 * tint (a fallback tile colour), and frame: whether the site allows being
 * shown in a frame. Sites that refuse (X-Frame-Options / frame-ancestors,
 * e.g. GitHub) set frame: false and open as a card with "Open in new tab".
 *
 * native: a page the Browser builds itself (GitHub refuses framing, so its
 * repos come from app/api/github).
 * GridCalc sends X-Frame-Options: DENY, so it opens as a card.
 */
export const SITES = [
  // (0.6.58) First, on the owner's call: live on VIT's own domain (not an
  // abgupta.me subdomain, the one exception). Its footer, humans.txt,
  // JSON-LD and llms.txt credit the owner and link back here; it sends no
  // frame headers.
  { id: 'vitinnovations', icon: '/browser/vitinnovations.png', title: 'VIT Innovations', url: 'https://innovations.vit.ac.in', blurb: "The official site of VIT's Office of Innovation, Startup and Technology Transfer: its cells, events, the VINNER Makerspace and policies. Designed and built it in HTML, CSS and JavaScript.", line: 'The official site of VIT’s innovation office.', tint: '#33409a', frame: true },
  { id: 'gullak', icon: '/browser/gullak.svg', title: 'Gullak', url: 'https://gullak.abgupta.me', blurb: 'Learn money: practise with play money on real markets.', line: 'Learn money with play money, on real markets.', tint: '#c9974a', frame: true },
  { id: 'pro', icon: '/browser/pro.svg', title: 'PRO', url: 'https://pro.abgupta.me/login', blurb: 'Project Online Repository: the department record of student projects, teams, guides and evaluations.', line: 'The department’s record of student projects.', tint: '#7a8fb0', frame: true },
  { id: 'gridcalc', icon: '/browser/gridcalc.svg', title: 'GridCalc', url: 'https://gridcalc.abgupta.me', blurb: 'A virtualized spreadsheet with its own formula parser, evaluator and dependency-aware recalculation.', line: 'A spreadsheet with its own formula engine.', tint: '#6f9a7a', frame: true },
  { id: 'pm', icon: '/browser/pm.svg', title: 'Product Explorer', url: 'https://pm.abgupta.me', blurb: 'Browse, search and save products from a live catalogue.', line: 'Browse, search and save from a live catalogue.', tint: '#8f6f9e', frame: true },
  { id: 'focusflow', icon: '/browser/focusflow.svg', title: 'FocusFlow', url: 'https://focusflow.abgupta.me', blurb: 'A productivity dashboard: tasks, a kanban board and calendar events in one place.', line: 'Tasks, a kanban board and a calendar in one place.', tint: '#3f8f5f', frame: true },
  { id: 'rangaayan', icon: '/browser/rangaayan.png', title: 'Rangaayan', url: 'https://rangaayan.abgupta.me', blurb: 'A marketplace for rural women entrepreneurs, with NGO training and AI pricing. Built with Sunrit Jana and Bhakti Wagh.', line: 'A marketplace for rural women entrepreneurs.', tint: '#7a4a2a', frame: true },
  { id: 'sastidawai', icon: '/browser/sastidawai.svg', title: 'Sasti Dawai', url: 'https://sastidawai.abgupta.me', blurb: 'A prescription photo becomes the exact Jan Aushadhi generics and a clear medicine schedule. Built on AWS for Techfest IIT Bombay.', line: 'From a prescription photo to generic medicines.', tint: '#2f7d74', frame: true },
  { id: 'brew', icon: '/browser/brew.svg', title: 'Brew & Bites', url: 'https://brewandbites.abgupta.me', blurb: 'A website for a café, Brew & Bites.', line: 'A website for a café.', tint: '#8a5a3a', frame: true },
  { id: 'github', icon: '/browser/github.svg', native: 'github', title: 'GitHub', url: 'https://github.com/AbGisHere', blurb: 'The code behind the projects.', line: 'The code behind the projects.', tint: '#3a3530', frame: false },
];

/** The origins the CSP lets the Browser frame. */
export const FRAME_ORIGINS = [...new Set(SITES.filter(s => s.url && s.frame).map(s => new URL(s.url).origin))];
