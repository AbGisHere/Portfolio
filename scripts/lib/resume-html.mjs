// The résumé's PDFs as HTML (scripts/resume-pdf.mjs prints them): the full one,
// and the same cut to one page. Kept apart so the unit tests can hash them: a
// PDF made from other words, or another layout, is stale.
import { createHash } from 'node:crypto';
import { RESUME, condensed } from '../../app/resume.js';
import { SITES } from '../../components/mac/browserSites.mjs';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const a = (url, text) => `<a href="${esc(url)}">${esc(text)}</a>`;
const urlOf = l => l.url || (l.site && new URL(SITES.find(s => s.id === l.site).url).origin);

const entry = e => {
  const url = urlOf(e);
  const links = (e.links || []).map(l => (urlOf(l) ? a(urlOf(l), l.label) : esc(l.label)) + (l.note ? ` (${esc(l.note)})` : '')).join(' · ');
  const inline = !e.bullets && !e.aside;
  if (inline) return `<p class="row"><b>${esc(e.title)}:</b> ${e.line ? esc(e.line) : links}</p>`;
  // Condensed, a project or a hackathon runs on from its title (`condensed`).
  if (e.run) {
    return `<p class="run"><b>${url ? a(url, e.title) : esc(e.title)}</b> · <i>${esc(e.aside)}</i> · ${esc(e.bullets[0])}</p>`;
  }
  return `<div class="entry"><div class="top"><h3>${url ? a(url, e.title) : esc(e.title)}${e.line ? `<small>${esc(e.line)}</small>` : ''}</h3>${e.aside ? `<span>${esc(e.aside)}</span>` : ''}</div>${e.bullets ? `<ul>${e.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>`;
};

/** The full one breathes: larger type, wider margins, what a
    thing is built with on its own line, and no entry split across pages. */
const FULL = `
@page{margin:13mm 15mm}
body{font-size:9.2pt;line-height:1.38}
header{display:block}header div{margin-top:5pt;text-align:left}
h1{font-size:24pt}
h2{margin:11pt 0 4.5pt;padding-bottom:2pt;font-size:11.5pt;break-after:avoid}
h3{font-size:10pt}h3 small{display:block;margin:.6pt 0 0;font-size:9.2pt}
.entry{break-inside:avoid}
.entry+.entry,.entry+.row,.row+.entry{margin-top:7pt}.row+.row{margin-top:2.4pt}
ul{padding-left:11pt;margin-top:1.8pt}li{margin-top:1.5pt}`;

export const resumeHtml = (fontUrl = '', short = false) => {
  const resume = short ? condensed() : RESUME;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(RESUME.name)}, résumé</title><style>
@font-face{font-family:Unbounded;font-weight:800;src:url(${fontUrl}) format('woff2')}
@page{size:A4;margin:8mm 11.5mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font:8.2pt/1.245 'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1c1710}
a{color:#80540f;text-decoration:none}
.named h3,.named .run b{color:#80540f}.named a{text-decoration:underline;text-decoration-thickness:.4pt;text-underline-offset:1.4pt;text-decoration-color:rgb(128 84 15/55%)}
h1{font:800 19pt/1.05 Unbounded;letter-spacing:-.02em}
header{display:flex;justify-content:space-between;align-items:center}header div{text-align:right}
.role{color:#5b5145}
.contact{margin-top:1.5pt}
h2{margin:5.2pt 0 2.2pt;padding-bottom:1.2pt;font-size:10pt;font-weight:700;color:#80540f;border-bottom:.5pt solid #cdbb9a}
h3{font-size:9pt;font-weight:700}
.entry+.entry,.entry+.row{margin-top:4pt}.row+.row{margin-top:1.2pt}.row+.entry{margin-top:4pt}
.run{margin-top:2pt}.run+.entry,.run+.row{margin-top:3.6pt}.run i{color:#5b5145}
.top{display:flex;justify-content:space-between;gap:12pt;align-items:baseline}
.top span{color:#5b5145}
h3 small{margin-left:6pt;font-size:8.2pt;font-weight:400;color:#5b5145}
.top span{white-space:nowrap}
ul{padding-left:10pt;margin-top:1pt}li{margin-top:.8pt}li::marker{color:#80540f}
${short ? '' : FULL}</style></head><body>
<header><h1>${esc(RESUME.name)}</h1><div><p class="role">${esc(RESUME.role)}</p>
<p class="contact">${[a(RESUME.site.url, RESUME.site.text), a(`mailto:${RESUME.email}`, RESUME.email), ...RESUME.links.map(l => a(l.url, l.text))].join(' · ')}</p></div></header>
${resume.sections.map(s => `<h2>${esc(s.title)}</h2><section${s.named ? ' class="named"' : ''}>${s.entries.map(entry).join('')}</section>`).join('\n')}
</body></html>`;
};

export const resumeHash = short => createHash('sha256').update(resumeHtml('', short)).digest('hex').slice(0, 12);
