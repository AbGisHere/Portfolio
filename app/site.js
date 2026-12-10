import { SITES } from '../components/mac/browserSites.mjs';

/**
 * Facts about the site that more than one file needs: metadata, JSON-LD,
 * robots, sitemap. Keep this to things that are true today — see PRODUCT.md's
 * evidence rules before adding anything here.
 */

// The canonical origin. The domain lives in config, not here: `SITE_URL`
// overrides (e.g. to pick one of several production domains), then Vercel's
// `VERCEL_PROJECT_PRODUCTION_URL` (set on every build, the project's primary
// production domain), then localhost for local builds.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const url = (
  process.env.SITE_URL ||
  (productionHost ? `https://${productionHost}` : 'http://localhost:3000')
).replace(/\/$/, '');

export const SITE = {
  url,
  name: 'Abhinav Gupta',
  givenName: 'Abhinav',
  familyName: 'Gupta',
  alternateName: 'AbG',
  role: 'Software engineer',
  // (0.6.32) Under 160 characters, so search results show it whole.
  description:
    'Abhinav Gupta (AbG), software engineer. A portfolio built as one hand-made WebGL scene, where a laptop on a desk runs an OS of its own with live projects.',
  github: 'https://github.com/AbGisHere',
  githubUser: 'AbGisHere',
  // The public address (forwards to the owner); never the private one.
  email: 'hello@abgupta.me',
};

// (0.6.32) The projects, as the OS's Browser lists them (browserSites.mjs),
// for the page's own HTML, the JSON-LD and llms.txt: one list, so they
// can't drift apart. Each at its site's root.

export const PROJECTS = SITES.filter(s => !s.native && s.url).map(s => ({
  name: s.title,
  url: `${new URL(s.url).origin}/`,
  description: s.blurb,
}));
