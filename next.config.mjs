/** @type {import('next').NextConfig} */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { FRAME_ORIGINS } from './components/mac/browserSites.mjs';

// (0.6.3) The OS's "Power Source" (the battery menu): what the site is
// running on, worked out where it's built or served. A host first, from
// the variables it sets; else the machine itself (on a Mac, its model
// name, e.g. "MacBook Pro"); never a hostname or anything personal.
function powerSource() {
  const e = process.env;
  if (e.POWER_SOURCE) return e.POWER_SOURCE;
  if (e.NEXT_PUBLIC_POWER_SOURCE) return e.NEXT_PUBLIC_POWER_SOURCE;
  if (e.VERCEL) return 'Vercel';
  if (e.NETLIFY) return 'Netlify';
  if (e.CF_PAGES) return 'Cloudflare Pages';
  if (e.RENDER) return 'Render';
  if (e.RAILWAY_ENVIRONMENT) return 'Railway';
  if (e.FLY_APP_NAME) return 'Fly.io';
  if (e.AWS_APP_ID) return 'AWS Amplify';
  if (e.GITHUB_ACTIONS) return 'GitHub Actions';
  if (e.CI) return 'a CI runner';
  if (process.platform === 'darwin') {
    try {
      const out = execFileSync('system_profiler', ['SPHardwareDataType'], { encoding: 'utf8', timeout: 4000 });
      const m = out.match(/Model Name:\s*(.+)/);
      if (m) return m[1].trim();
    } catch {}
    return 'a Mac';
  }
  if (process.platform === 'win32') return 'a Windows PC';
  if (process.platform === 'linux') return 'a Linux machine';
  return 'a computer';
}

// (0.5.44) Security headers on every route. Inline scripts are the theme
// script, Next's bootstrap and the JSON-LD; Vercel Analytics loads from the
// site's own origin (/_vercel/insights), so 'self' covers it. The renderer
// builds the house in a worker (blob: allowed). (0.6.26) The OS's Browser
// may frame exactly the project sites in components/mac/browserSites.mjs.
const isDev = process.env.NODE_ENV !== 'production';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  `frame-src ${FRAME_ORIGINS.length ? FRAME_ORIGINS.join(' ') : "'none'"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const nextConfig = {
  poweredByHeader: false,
  // The release, for the OS's Settings.
  env: { NEXT_PUBLIC_POWER_SOURCE: powerSource(), NEXT_PUBLIC_SITE_VERSION: version },
  // Strip comments & indentation from GLSL template literals in production
  // builds only (source files and `next dev` stay untouched).
  turbopack: {
    rules: {
      '*.js': {
        condition: {
          all: [
            'production',
            { path: /(?:^|\/)components\/(?:gradient\/gl|mac)\/[^/]+\.js$/ },
          ],
        },
        loaders: ['./scripts/glsl-strip-loader.cjs'],
      },
    },
  },
  // The local harness builds into its own directory (NEXT_DIST_DIR), so a
  // production build never touches a running `next dev`'s cache.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // (0.5.13) The prebuilt house is fetched by its worker's content hash, so
  // it can be kept a year; the moon's photo a day (its name doesn't change).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: CSP },
        ],
      },
      { source: '/house/:path+', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      {
        source: '/house/house.bin.br',
        headers: [
          { key: 'Content-Type', value: 'application/octet-stream' },
          { key: 'Content-Encoding', value: 'br' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // (0.5.16) The shipped lightmap, named by its hash in the query.
      { source: '/lightmap/:path+', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      {
        source: '/lightmap/lightmap.bin.br',
        headers: [
          { key: 'Content-Type', value: 'application/octet-stream' },
          { key: 'Content-Encoding', value: 'br' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      { source: '/moon.jpg', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // (0.6.7) The intro's skies (`npm run intro-backdrop`), as the moon:
      // their names don't change when they're rendered again.
      { source: '/intro/:path+', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // (0.6.81) The stills where the 3D scene can't run: retaken in place too.
      { source: '/stills/:path+', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // (0.6.33) The Browser's favicons, as the moon: kept a day rather
      // than revalidated on every open.
      { source: '/browser/:path+', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
};

export default nextConfig;
