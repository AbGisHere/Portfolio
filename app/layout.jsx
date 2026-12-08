import AtmosphereField from '@/components/AtmosphereField';
import SmoothScroll from '@/components/SmoothScroll';
import ThemeProvider from '@/components/ThemeProvider';
import { Analytics } from '@vercel/analytics/next';
import { fontVariables } from './fonts';
import { SITE } from './site';
import './globals.css';
import '@/styles/utilities.css';

// Routes set their own `title` and get "<title> · Abhinav Gupta"; `canonical`
// resolves against metadataBase. The share image is the opengraph-image
// file beside this layout; Next fills twitter:image (and its alt) from it.
export const metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s · ${SITE.name}` },
  description: SITE.description,
  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE.name,
    title: SITE.name,
    description: SITE.description,
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE.name,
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

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': `${SITE.url}/#person`,
      name: SITE.name,
      alternateName: 'AbG',
      url: SITE.url,
      description: SITE.description,
      jobTitle: SITE.role,
      sameAs: [SITE.github],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE.url}/#website`,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: 'en',
      publisher: { '@id': `${SITE.url}/#person` },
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
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
