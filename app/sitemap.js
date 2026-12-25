import { RESUME_PDF } from './resumePdf';
import { SITE } from './site';

// One entry per live route. Add routes here as they ship; never list one
// that doesn't resolve.
// The full résumé is listed too (search engines index PDFs); not the condensed
// one, which says the same and would compete with it.
const ROUTES = [
  { path: '/', priority: 1 },
  { path: `/${RESUME_PDF.file}`, priority: 0.8 },
];

export default function sitemap() {
  const lastModified = new Date();
  return ROUTES.map(({ path, priority }) => ({
    url: `${SITE.url}${path === '/' ? '' : path}`,
    lastModified,
    changeFrequency: 'monthly',
    priority,
  }));
}
