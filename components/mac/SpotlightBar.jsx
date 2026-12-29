'use client';

import { useLayoutEffect, useRef } from 'react';
import { SpotIcon } from './SpotlightIcons';
import { MODES, SCOPES } from './spotlightModes';
import { closeSpotlight, earlier, setSpotlight, setSpotlightField, spotlightKey, useSpotlight } from './spotlightStore';
import { composing } from './typed';
import styles from './Spotlight.module.css';

/**
 * Spotlight's field, inside the island (DynamicIsland.jsx): what's typed,
 * the rest of what Return would open beside it, and its icon at the end.
 * The results are SpotlightSheet.jsx's, which takes the arrows and Return.
 */
export default function SpotlightBar({ leaving, duo }) {
  const now = useSpotlight();
  // Folding away it keeps what it said, rather than emptying first.
  const last = useRef(now);
  if (!leaving) last.current = now;
  const { q, mode, scope, hit } = last.current;
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (leaving) return void el.blur();
    setSpotlightField(el);
    if (getComputedStyle(el).visibility === 'visible') el.focus({ preventScroll: true });
    return () => setSpotlightField(null);
  }, [leaving]);

  const token = MODES.find(m => m.id === mode)?.title ?? SCOPES[scope];
  const starts = hit && q && hit.title.toLowerCase().startsWith(q.toLowerCase());
  // Past the field's width the words would run under the icon.
  const room = q.length < (duo ? 22 : 26);
  const tail = !hit || !q || !room ? null : hit.tail ? { rest: '', note: hit.tail } : { rest: starts ? hit.title.slice(q.length) : '', note: ` — ${starts ? hit.verb : hit.title}` };

  const onKeyDown = e => {
    if (composing(e)) return;
    const used = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    const el = e.currentTarget;
    const picked = (e.metaKey || e.ctrlKey) && !e.altKey && MODES.find(m => m.key === e.key);
    if (picked) {
      used();
      setSpotlight({ mode: picked.id, scope: null });
    } else if (e.key === 'Escape') {
      used();
      if (q) setSpotlight({ q: '' });
      else if (mode || scope) setSpotlight({ mode: null, scope: null });
      else closeSpotlight();
    } else if (e.key === 'Backspace' && !q && (mode || scope)) {
      used();
      setSpotlight({ mode: null, scope: null });
    } else if (spotlightKey(e)) {
      used();
    } else if (e.key === 'ArrowUp') {
      used();
      const was = earlier(q);
      if (was) setSpotlight({ q: was });
    } else if ((e.key === 'Tab' && !e.shiftKey) || (e.key === 'ArrowRight' && el.selectionStart === q.length)) {
      if (e.key === 'Tab') used();
      if (starts && hit.title.length > q.length) {
        used();
        setSpotlight({ q: hit.title });
      }
    }
  };

  return (
    <div className={styles.bar} data-leaving={leaving || undefined} role="search">
      {token && <span className={styles.token}>{token}</span>}
      <span className={styles.typed}>
        <input
          ref={ref}
          value={q}
          onChange={e => setSpotlight({ q: e.target.value })}
          onKeyDown={onKeyDown}
          readOnly={leaving}
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={200}
          placeholder={token ? `Search ${token}` : 'Search or Ask'}
          aria-label="Search or ask"
          role="combobox"
          aria-expanded="true"
          aria-controls="spotlight-list"
          aria-autocomplete="list"
          aria-activedescendant={hit ? 'spotlight-on' : undefined}
        />
        {!q && <span className={styles.caret} aria-hidden="true" />}
        {tail && (
          <span className={styles.ghost} aria-hidden="true">
            <span>{q}</span>
            <span className={styles.tail}>
              {tail.rest}
              {tail.note}
            </span>
          </span>
        )}
      </span>
      <SpotIcon key={hit?.title ?? ''} icon={(q && hit?.icon) || { glyph: 'search' }} className={styles.barIcon} />
    </div>
  );
}
