import { notFound } from 'next/navigation';
import MacDesktop from '@/components/mac/MacDesktop';

// (0.6.30) A dev-only route for trying the Duo's OS full screen, as /mac is
// for the laptop's. Not built for production: never served, crawled or in
// the sitemap.
export const metadata = {
  title: 'Duo (dev)',
  description: "The iPhone Duo's OS full screen, for development only.",
  robots: { index: false, follow: false },
};

export default function Duo() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <MacDesktop duo />;
}
