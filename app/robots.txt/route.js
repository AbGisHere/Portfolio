import { SITE } from '../site';

// Everything is open, AI crawlers included: being findable and quotable by
// assistants is part of the point. The named agents are listed so the intent
// is explicit rather than inherited from the wildcard.
// (0.6.58) Written out as text (it was app/robots.js) so it can carry the
// rights line, as llms.txt does; the rules are the ones Next generated.
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Google-CloudVertexBot',
  'Applebot-Extended',
  'Amazonbot',
  'Meta-ExternalAgent',
  'Meta-ExternalFetcher',
  'DuckAssistBot',
  'MistralAI-User',
  'CCBot',
];

export const dynamic = 'force-static';

export function GET() {
  const body = `# ${SITE.copyright}
# Crawling and quoting are welcome; copying or reusing the site's code, design or artwork is not.

User-Agent: *
Allow: /

${AI_CRAWLERS.map(a => `User-Agent: ${a}`).join('\n')}
Allow: /

Sitemap: ${SITE.url}/sitemap.xml
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
