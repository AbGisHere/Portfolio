'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { RESUME, RESUME_SKILLS } from '../../app/resume';
import { RESUME_PDF, RESUME_SHORT_PDF } from '../../app/resumePdf';
import { launchApp, setControls } from './appControls';
import GlassButton from './GlassButton';
import { openProject } from './homeFolder';
import { osReduceMotion } from './motionStore';
import styles from './AboutApp.module.css';

/**
 * About: the owner's résumé (app/resume.js) as a sheet of paper on the
 * window, white by day and lit by the lamp at night. The sidebar holds its
 * sections, the skills that light up what was built with them, its two PDFs
 * (this one, and one page) and a way to write; in a narrow window (the Duo)
 * the sections and the PDFs are a row on top. Its buttons are real glass
 * (GlassButton.jsx).
 */
const NARROW_MM = 112;
const ROLE = RESUME.role.split(', ').map((s, i, all) => (i < all.length - 1 ? `${s}, ` : s));

const still = () => osReduceMotion() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What a picked skill does to something: lit if it's built with it, else faded. */
const lit = (skill, tech) => (skill ? { 'data-lit': tech?.includes(skill) ? '' : undefined, 'data-faded': tech?.includes(skill) ? undefined : '' } : null);

const Out = ({ href, children, ...rest }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
    {children}
  </a>
);

function EntryLinks({ links }) {
  return (
    <ul className={styles.links}>
      {links.map(l => (
        <li key={l.label}>
          <Out href={l.url} className={styles.link}>{l.label}</Out>
        </li>
      ))}
    </ul>
  );
}

function Entry({ entry, skill }) {
  const { title, aside, line, bullets, links, url, site, tech } = entry;
  return (
    <div className={styles.entry} data-entry={title} {...lit(skill, tech)}>
      <div className={styles.top}>
        <h5>
          {site ? (
            <button type="button" className={styles.link} title={`Open ${title} in the Browser`} onClick={() => openProject(site)}>
              {title}
            </button>
          ) : url ? (
            <Out href={url} className={styles.link} title={url.includes('github.com') ? `${title} on GitHub` : `Open ${title} in a new tab`}>{title}</Out>
          ) : (
            title
          )}
        </h5>
        {aside && <span className={styles.aside}>{aside}</span>}
      </div>
      {line && <p className={styles.line}>{line}</p>}
      {bullets && (
        <ul className={styles.bullets}>
          {bullets.map(b => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      {links && <EntryLinks links={links} />}
    </div>
  );
}

/** The AbG seal, a coin to anyone who clicks it (EasterEggs.md). */
function Seal() {
  const [flips, setFlips] = useState(0);
  return (
    <div className={styles.sealBox}>
      <button type="button" className={styles.seal} aria-label="AbG" onClick={() => setFlips(n => n + 1)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={flips} src="/apple-icon.png" alt="" draggable={false} data-flip={flips > 0 || undefined} />
      </button>
      <span className={styles.toss} role="status">
        {flips > 0 && (flips % 2 ? 'Heads: interview.' : 'Tails: also interview.')}
      </span>
    </div>
  );
}

export default memo(function AboutApp({ widthPx = 0 }) {
  const root = useRef(null);
  const scroller = useRef(null);
  const tabs = useRef(null);
  const sectionsRef = useRef([]);
  // Compute initial narrow state from Window's known width and the screen's
  // inline `--mm` before first paint so narrow / large-text opens never mount
  // the desktop sidebar only to tear it down and reflow synchronously.
  const [narrow, setNarrow] = useState(() => {
    if (typeof document === 'undefined' || !widthPx) return false;
    const screen = document.querySelector('[data-screen]');
    const mm = parseFloat(screen?.style.getPropertyValue('--mm')) || 0;
    return mm > 0 ? widthPx / mm < NARROW_MM : false;
  });
  const [at, setAt] = useState(RESUME.sections[0].id);
  const [skill, setSkill] = useState(null);
  // A section just asked for stays the current one until its glide ends, even
  // when the sheet's end stops it short of the top.
  const held = useRef(0);

  // Narrow is measured in the screen's millimetres, so the laptop and the
  // Duo answer alike at any size, and a zoomed text size counts too.
  useEffect(() => {
    const el = root.current;
    const screen = el?.closest('[data-screen]');
    const readMm = () => parseFloat(screen?.style.getPropertyValue('--mm')) || parseFloat(getComputedStyle(el).getPropertyValue('--mm')) || 1;
    const measure = w => {
      const mm = readMm();
      const width = typeof w === 'number' && w > 0 ? w : el.offsetWidth;
      if (width > 0) setNarrow(width / mm < NARROW_MM);
    };
    const ro = new ResizeObserver(entries => {
      measure(entries[0]?.contentRect?.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!widthPx) return;
    const screen = root.current?.closest('[data-screen]');
    const mm = parseFloat(screen?.style.getPropertyValue('--mm')) || 0;
    if (mm > 0) setNarrow(widthPx / mm < NARROW_MM);
  }, [widthPx]);

  useEffect(() => {
    sectionsRef.current = [...(scroller.current?.querySelectorAll('[data-section]') ?? [])];
  }, []);

  const scrollTo = useCallback(top => {
    scroller.current?.scrollTo({ top: Math.max(0, top), behavior: still() ? 'auto' : 'smooth' });
  }, []);

  const go = useCallback(
    id => {
      const box = scroller.current;
      const el = box?.querySelector(`[data-section="${id}"]`);
      if (!el) return;
      held.current = performance.now() + 900;
      setAt(id);
      // The first section shows the sheet's head with it.
      scrollTo(id === RESUME.sections[0].id ? 0 : el.offsetTop - box.clientHeight * 0.04);
    },
    [scrollTo],
  );

  const onScroll = () => {
    if (performance.now() < held.current) return;
    const box = scroller.current;
    const all = sectionsRef.current;
    if (!all.length) return;
    const line = box.scrollTop + box.clientHeight * 0.3;
    let now = all[0];
    for (const el of all) if (el.offsetTop <= line) now = el;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) now = all[all.length - 1];
    setAt(now.dataset.section);
  };

  // One entry, for Spotlight (spotlightRun.js).
  const entry = useCallback(
    title => {
      const box = scroller.current;
      const el = [...(box?.querySelectorAll('[data-entry]') ?? [])].find(e => e.dataset.entry === title);
      if (el) scrollTo(el.offsetTop - box.clientHeight * 0.12);
    },
    [scrollTo],
  );

  const find = useCallback(name => setSkill(s => (s === name ? null : name)), []);

  // The first thing built with a skill comes into view, if it isn't already.
  useEffect(() => {
    if (!skill) return;
    const box = scroller.current;
    const m = box.querySelector('[data-lit]');
    if (!m) return;
    const b = box.getBoundingClientRect();
    const r = m.getBoundingClientRect();
    if (r.top >= b.top && r.top < b.bottom - b.height * 0.2) return;
    scrollTo(m.offsetTop - box.clientHeight * 0.16);
  }, [skill, scrollTo]);

  // The Duo's row keeps the current section in sight.
  useEffect(() => {
    const row = tabs.current;
    const el = narrow && row?.querySelector('[aria-current]');
    if (el) row.scrollTo({ left: el.offsetLeft - row.clientWidth * 0.3, behavior: still() ? 'auto' : 'smooth' });
  }, [at, narrow]);

  useEffect(() => {
    setControls('about', { sections: RESUME.sections, at, go, entry, skill, skills: RESUME_SKILLS, find });
  });
  useEffect(() => () => setControls('about', null), []);

  const sections = RESUME.sections.map(s => (
    <button key={s.id} type="button" className={styles.place} aria-current={at === s.id ? 'true' : undefined} onClick={() => go(s.id)}>
      {s.title}
    </button>
  ));
  const downloads = (full, short) => (
    <>
      <GlassButton as="a" gold href={RESUME_PDF.href} download={RESUME_PDF.file} aria-label="Download the résumé, PDF" title="Download the résumé, PDF">
        {full}
      </GlassButton>
      <GlassButton as="a" href={RESUME_SHORT_PDF.href} download={RESUME_SHORT_PDF.file} aria-label="Download the condensed résumé, one page, PDF" title="Download the condensed résumé, one page, PDF">
        {short}
      </GlassButton>
    </>
  );

  return (
    <div ref={root} className={styles.about} data-narrow={narrow || undefined}>
      {narrow ? (
        <div className={styles.bar}>
          <nav ref={tabs} className={styles.tabs} aria-label="On this résumé">
            {sections}
          </nav>
          {downloads('PDF', '1 page')}
        </div>
      ) : (
        <aside className={styles.side}>
          <div className={styles.lists}>
            <p className={styles.sideHead}>On this résumé</p>
            <nav className={styles.places} aria-label="On this résumé">
              {sections}
            </nav>
            <p className={styles.sideHead} id="about-used">Where I’ve used</p>
            <div className={styles.skills} role="group" aria-labelledby="about-used">
              {RESUME_SKILLS.map(s => (
                <button key={s} type="button" aria-pressed={skill === s} onClick={() => find(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.foot}>
            {downloads('Download résumé', 'Condensed (1 page)')}
            <GlassButton onClick={() => launchApp('mail')}>Write to me</GlassButton>
          </div>
        </aside>
      )}
      <div ref={scroller} className={styles.desk} onScroll={onScroll} tabIndex={0} role="region" aria-label="Résumé">
        <article className={styles.sheet}>
          <header className={styles.head}>
            <div>
              <h3>{RESUME.name}</h3>
              <p className={styles.role}>{ROLE.map(s => <span key={s}>{s}</span>)}</p>
              <p className={styles.contact}>
                <button type="button" className={styles.link} title="Write in Mail" onClick={() => launchApp('mail')}>
                  {RESUME.email}
                </button>
                {RESUME.links.map(l => (
                  <Out key={l.label} href={l.url} className={styles.link}>{l.label}</Out>
                ))}
              </p>
            </div>
            <Seal />
          </header>
          {RESUME.sections.map(s => (
            <section key={s.id} data-section={s.id} data-named={s.named || undefined} aria-label={s.title}>
              <h4>{s.title}</h4>
              {s.entries.map(e => (
                <Entry key={e.title} entry={e} skill={skill} />
              ))}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
});
