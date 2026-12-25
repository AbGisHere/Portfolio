import AtmosphereField from '@/components/AtmosphereField';
import SmoothScroll from '@/components/SmoothScroll';
import ThemeProvider from '@/components/ThemeProvider';
import VercelAnalytics from '@/components/VercelAnalytics';
import { fontVariables } from './fonts';
import { CERTIFICATIONS } from './resume';
import { PROJECTS, SITE } from './site';
import './globals.css';
import '@/styles/utilities.css';

// Routes set their own `title` and get "<title> · Abhinav Gupta"; `canonical`
// resolves against metadataBase. The share image is the opengraph-image
// file beside this layout; Next fills twitter:image (and its alt) from it.
// (0.6.32) The name with the role in results and shares; the profile
// Open Graph type (a person's site); search engines may show the full
// snippet and the share image large.
const TITLE = `${SITE.name} (${SITE.alternateName}) — ${SITE.role} · ${SITE.focus}`;
export const metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: TITLE, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  other: { copyright: SITE.copyright }, // (0.6.58) <meta name="copyright">
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  openGraph: {
    type: 'profile',
    url: '/',
    siteName: SITE.name,
    title: TITLE,
    description: SITE.description,
    locale: 'en_US',
    firstName: SITE.givenName,
    lastName: SITE.familyName,
    username: SITE.githubUser,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: SITE.description,
  },
};

// viewport-fit=cover lets the scene run under notches and rounded corners in
// landscape instead of sitting inside letterbox bars. theme-color starts on
// the day sky's top stop; ThemeProvider keeps it in step with the scene.
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3f68a6',
};

// Runs before first paint so a returning night visitor's backdrop is already
// night, rather than flashing the day sky until React reads localStorage.
const THEME_SCRIPT = `try{var q=(new URLSearchParams(location.search)).get('theme');var t=(q==='day'||q==='night')?q:localStorage.getItem('abg-theme');if(t==='day'||t==='night'){document.documentElement.dataset.theme=t;if(t==='night'){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content='#161b2a'}}}catch(e){}` +
  // (0.3.11) A reload starts at the top of the page, not where the browser
  // left the scroll (the owner, 2026-10-06); the theme above is kept.
  `;try{history.scrollRestoration='manual'}catch(e){}` +
  // Errors on old browsers, kept (at most 20) for `npm run device-profile` to read:
  // thrown, failed loads, rejected promises, and React's own reports, which go
  // to console.error where `reportError` is missing (before Safari 15.4).
  `;(function(){window.__errors=[];var E=function(m){if(window.__errors.length<20)window.__errors.push(String(m).slice(0,240))};` +
  `addEventListener('error',function(e){E(e.message||(e.target&&(e.target.src||e.target.href))||e.type)},true);` +
  `addEventListener('unhandledrejection',function(e){E(e.reason&&e.reason.message||e.reason)});` +
  `var ce=console.error;console.error=function(){E([].map.call(arguments,function(a){return String(a)}).join(' '));return ce.apply(console,arguments)}})();`;

// (0.6.32) A profile page (schema.org ProfilePage, which search engines read
// for a person's own site) about the person, and the projects as a list of
// their works, from the same list as the page and the OS (site.js).
const person = { '@id': `${SITE.url}/#person` };
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': `${SITE.url}/#person`,
      name: SITE.name,
      givenName: SITE.givenName,
      familyName: SITE.familyName,
      alternateName: SITE.alternateName,
      url: SITE.url,
      email: `mailto:${SITE.email}`,
      description: SITE.description,
      jobTitle: SITE.role,
      sameAs: [SITE.github, SITE.linkedin],
      // (0.6.37) From the résumé: what tells this Abhinav Gupta apart.
      homeLocation: {
        '@type': 'Place',
        name: SITE.home.city,
        address: { '@type': 'PostalAddress', addressLocality: SITE.home.city, addressRegion: SITE.home.region, addressCountry: SITE.home.country },
      },
      alumniOf: { '@type': 'CollegeOrUniversity', name: SITE.education.school, url: SITE.education.schoolUrl },
      hasCredential: [
        {
          '@type': 'EducationalOccupationalCredential',
          name: `${SITE.education.degree}, expected ${SITE.education.graduates}`,
          credentialCategory: 'degree',
          recognizedBy: { '@type': 'CollegeOrUniversity', name: SITE.education.school },
        },
        ...CERTIFICATIONS.map(c => ({
          '@type': 'EducationalOccupationalCredential',
          name: c.label,
          url: c.url,
          credentialCategory: 'certificate',
          recognizedBy: { '@type': 'Organization', name: 'Anthropic' },
        })),
      ],
      knowsAbout: SITE.skills,
      award: SITE.awards,
      hasOccupation: SITE.experience.map(e => ({
        '@type': 'Occupation',
        name: e.role,
        description: `${e.org}, ${e.where}, ${e.when}. ${e.what}`,
      })),
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE.url}/#website`,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: 'en',
      publisher: person,
      // (0.6.58) The rights, as LICENSE states them.
      copyrightHolder: person,
      copyrightYear: 2026,
      copyrightNotice: SITE.copyright,
    },
    {
      '@type': 'ProfilePage',
      '@id': `${SITE.url}/#profile`,
      url: SITE.url,
      name: TITLE,
      description: SITE.description,
      inLanguage: 'en',
      isPartOf: { '@id': `${SITE.url}/#website` },
      mainEntity: person,
      hasPart: { '@id': `${SITE.url}/#projects` },
    },
    {
      '@type': 'ItemList',
      '@id': `${SITE.url}/#projects`,
      name: `Projects by ${SITE.name}`,
      itemListElement: PROJECTS.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: { '@type': 'CreativeWork', name: p.name, url: p.url, description: p.description, author: person, creator: person },
      })),
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={fontVariables}
      // The theme script below sets data-theme before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* (0.6.32) The owner's GitHub is the owner's (rel=me). */}
        <link rel="me" href={SITE.github} />
        <link rel="me" href={SITE.linkedin} />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeProvider>
          {children}
          {/* The scene lives here, not in the pages, so it keeps running
              across navigation (404 → home carries on from the same sky and
              seed). It sits behind page content that has a z-index. */}
          <AtmosphereField />
          {/* Smooth scroll, and the descent's progress from it. */}
          <SmoothScroll />
        </ThemeProvider>
        {process.env.VERCEL && <VercelAnalytics />}
      </body>
    </html>
  );
}
