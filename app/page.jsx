import Stage from '@/components/Stage';
import DescentTrack from '@/components/scroll/DescentTrack';
import LetterboxLoader from '@/components/scroll/LetterboxLoader';
import { CERTIFICATIONS } from './resume';
import { RESUME_PDF, RESUME_SHORT_PDF } from './resumePdf';
import { PROJECTS, SITE } from './site';

// Server component: the heading and intro ship as real HTML, so the page has
// content before any script runs. They're visually hidden until the hero
// layer gives them a place in the scene. The scene itself is in the root
// layout (app/layout.jsx), so it persists across routes. The tracks give the
// page its scroll length: scrolling through them draws the camera back, then
// down onto the desk, then round to the house and onto its pool. The
// letterbox frames the two journeys as film (0.6.19).
export default function Home() {
  return (
    <Stage>
      {/* (0.6.32) What the scene holds, as real HTML: the projects the OS's
          Browser opens, the code, the contact address. For search engines,
          screen readers and anyone without WebGL; the same list as the OS
          (site.js), nothing it doesn't show. Out of the Tab order: they can't
          be seen, so focus would vanish into them. */}
      <div className="visually-hidden">
        <h1>{SITE.name}</h1>
        <p>{SITE.description}</p>
        {/* (0.6.37) The résumé's public facts, as text a search engine reads. */}
        <section aria-labelledby="about">
          <h2 id="about">About</h2>
          <p>
            {SITE.name} ({SITE.alternateName}) is a {SITE.role.toLowerCase()} from {SITE.home.city}, studying for a{' '}
            {SITE.education.degree} at {SITE.education.school}, batch of {SITE.education.graduates}, building full-stack
            web apps and real-time systems with {SITE.focus.replace('&', 'and')}.
          </p>
        </section>
        <section aria-labelledby="experience">
          <h2 id="experience">Experience</h2>
          <ul>
            {SITE.experience.map(e => (
              <li key={e.org}>
                {e.role}, {e.org}, {e.where} ({e.when}): {e.what}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="projects">
          <h2 id="projects">Projects</h2>
          <ul>
            {PROJECTS.map(p => (
              <li key={p.url}>
                <a href={p.url} tabIndex={-1}>
                  {p.name}
                </a>: {p.description}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="more-work">
          <h2 id="more-work">More work</h2>
          <ul>
            {SITE.work.map(w => (
              <li key={w.name}>
                {w.url ? <a href={w.url} tabIndex={-1}>{w.name}</a> : w.name}: {w.what}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="awards">
          <h2 id="awards">Hackathons and awards</h2>
          <ul>
            {SITE.awards.map(a => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="certifications">
          <h2 id="certifications">Certifications</h2>
          <ul>
            {CERTIFICATIONS.map(c => (
              <li key={c.url}>
                <a href={c.url} tabIndex={-1}>
                  {c.label}
                </a>, Anthropic
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="skills">
          <h2 id="skills">Skills</h2>
          <p>{SITE.skills.join(', ')}.</p>
        </section>
        <section aria-labelledby="elsewhere">
          <h2 id="elsewhere">Code and contact</h2>
          <ul>
            <li>
              Résumé: <a href={`/${RESUME_PDF.file}`} tabIndex={-1}>
                in full (PDF)
              </a>, <a href={`/${RESUME_SHORT_PDF.file}`} tabIndex={-1}>
                condensed to one page (PDF)
              </a>
            </li>
            <li>
              <a href={SITE.github} rel="me" tabIndex={-1}>
                GitHub
              </a>: the code behind the projects.
            </li>
            <li>
              <a href={SITE.linkedin} rel="me" tabIndex={-1}>
                LinkedIn
              </a>
            </li>
            <li>
              Email: <a href={`mailto:${SITE.email}`} tabIndex={-1}>
                {SITE.email}
              </a>
            </li>
          </ul>
        </section>
        {/* (0.6.58) The rights, as LICENSE states them (site.js). */}
        <p>{SITE.copyright}</p>
      </div>
      <DescentTrack name="about" />
      <DescentTrack name="desk" />
      <DescentTrack name="contact" />
      <LetterboxLoader />
    </Stage>
  );
}
