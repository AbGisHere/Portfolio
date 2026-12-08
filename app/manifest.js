import { SITE } from './site';

export default function manifest() {
  return {
    name: SITE.name,
    short_name: 'AbG',
    description: SITE.description,
    start_url: '/',
    display: 'browser',
    background_color: '#0c0c0d',
    theme_color: '#3f68a6',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
