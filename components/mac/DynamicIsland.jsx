'use client';

import { useState } from 'react';
import { APPS, AppIcon } from './apps';
import { useIsland } from './islandStore';
import { useWindows } from './windowStore';
import styles from './DynamicIsland.module.css';

/**
 * (0.6.1) The Dynamic Island is the laptop's own: at rest exactly the
 * hardware pill on the desk's lid (11.8 × 5.9 mm, its middle 4.8 mm down,
 * `screen.js`), camera and all. The OS only ever grows black around it:
 * a peek on hover (the front app either side of the camera), and an
 * activity dropping below it when something calls `islandShow()` (nothing
 * does yet: app launches and theme switches stay quiet, the owner's call). The camera never
 * moves, as it can't on the real thing.
 */
export default function DynamicIsland({ embedded = false, duo = false }) {
  const activity = useIsland();
  const { focus } = useWindows();
  const [hover, setHover] = useState(false);

  const mode = activity ? 'activity' : hover ? 'peek' : 'rest';
  const peek = focus
    ? { app: focus, title: APPS[focus].name }
    : { glyph: '◦', title: 'All quiet' };

  return (
    <div
      className={styles.island}
      data-mode={mode}
      data-embed={(embedded && !duo) || undefined}
      data-duo={duo || undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      role="status"
      aria-live="polite"
    >
      {mode === 'peek' && (
        <div className={styles.peek}>
          {peek.app ? (
            <AppIcon app={peek.app} className={styles.peekIcon} />
          ) : (
            <span className={styles.peekGlyph} aria-hidden="true">
              {peek.glyph}
            </span>
          )}
          <span className={styles.peekTitle}>{peek.title}</span>
        </div>
      )}
      {activity && (
        <div key={activity.id} className={styles.activity}>
          {activity.app ? (
            <AppIcon app={activity.app} className={styles.icon} />
          ) : (
            <span className={styles.glyph} aria-hidden="true">
              {activity.glyph}
            </span>
          )}
          <span className={styles.text}>
            <span className={styles.title}>{activity.title}</span>
            {activity.sub && <span className={styles.sub}>{activity.sub}</span>}
          </span>
          <span className={styles.pulse} aria-hidden="true" />
        </div>
      )}
      <span className={styles.camera} aria-hidden="true" />
    </div>
  );
}
