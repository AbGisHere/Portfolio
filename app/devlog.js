/**
 * The dev log (2026-12-26): how this site was built, in the owner's voice,
 * read by the OS's Notes app and Spotlight. Every number is CHANGELOG.md's,
 * in the release each note names; nothing goes in that isn't recorded there.
 * The owner approves the words before they ship.
 *
 * A block: a string (a paragraph) or { lines: [[when, what], …] }. `links`
 * open as Spotlight's results do (spotlightRun.js).
 */
export const DEVLOG = [
  {
    id: 'versions',
    pinned: true,
    title: 'How the versions work',
    date: '2026-12-26',
    body: [
      'I started this site over on 23 September 2026, and I’ve been adding it one layer at a time since. The number after the zero says which layer.',
      {
        lines: [
          ['0.1', 'A sky over some mountains, by day and by night.'],
          ['0.2', 'The camera pulls back, over a meadow.'],
          ['0.3', 'The desk, and everything on it.'],
          ['0.4', 'The house on the hill, and its pool.'],
          ['0.5', 'The mountains you land on, again, in 3D this time.'],
          ['0.6', 'This screen. You’re in it.'],
        ],
      },
      'That’s over 200 releases so far. Plenty of them fix something an earlier one broke.',
      'Next is 0.7, the navigation. 1.0.0 is when it ships.',
    ],
    links: [{ label: 'Which version is this?', open: ['pane', 'machine'] }],
  },
];

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dayText = iso => DAY.format(new Date(`${iso}T00:00:00Z`));

/** A dev log note as plain text: for Copy, and for searching. */
export function noteText(n) {
  const block = b => {
    if (typeof b === 'string') return b;
    return b.lines.map(l => l.join('  ')).join('\n');
  };
  return [n.title, [dayText(n.date), n.version].filter(Boolean).join(' · '), ...n.body.map(block)].join('\n\n');
}
