'use client';

import { useRouter } from 'next/navigation';

/**
 * SPA link back to `/` using `next/navigation`'s router (already in the
 * initial bundle via SmoothScroll) instead of `next/link`, keeping the live
 * atmosphere running across 404 → home without shipping `next/link`.
 */
export default function HomeLink({ className, children }) {
  const router = useRouter();
  const onClick = e => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) return;
    e.preventDefault();
    router.push('/');
  };

  return (
    <a href="/" className={className} onClick={onClick}>
      {children}
    </a>
  );
}
