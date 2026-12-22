'use client';

import dynamic from 'next/dynamic';
import { loadRetry } from './loadRetry';

const Analytics = dynamic(
  loadRetry(() => import('@vercel/analytics/next').then(m => m.Analytics)),
  { ssr: false },
);

export default function VercelAnalytics() {
  return <Analytics />;
}
