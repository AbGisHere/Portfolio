import { notFound } from 'next/navigation';
import MacDesktop from '@/components/mac/MacDesktop';

// (0.6) A dev-only route for trying the laptop's OS full screen. Not built
// for production, so it's never served, crawled or in the sitemap.
export const metadata = {
  title: 'Mac (dev)',
  description: "The laptop's OS full screen, for development only.",
  robots: { index: false, follow: false },
};

export default function Mac() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <MacDesktop />;
}
