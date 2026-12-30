'use client';

import { useRef } from 'react';
import GlassButton from './GlassButton';
import styles from './SearchField.module.css';

/**
 * The OS's one search field (2026-12-30): a pill of the same glass as its
 * buttons (GlassButton.jsx), a magnifier that turns gold while it's typed in,
 * and an × once there's something to clear. Finder, Notes and Settings use it
 * as it is; the Browser's address field is the same pill with its own insides.
 * `onChange` is given the text. `.field` sizes itself in em, so it follows the
 * app's text.
 */
export default function SearchField({ inputRef, value, onChange, label, placeholder = 'Search', className = '', ...rest }) {
  const own = useRef(null);
  const field = inputRef ?? own;
  return (
    <GlassButton as="label" even className={`${styles.field} ${className}`}>
      <Magnifier className={styles.lens} />
      <input
        ref={field}
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        {...rest}
      />
      {value !== '' && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear the search"
          // The field keeps the focus, or a phone's keyboard would go.
          onPointerDown={e => e.preventDefault()}
          onMouseDown={e => e.preventDefault()}
          onClick={() => {
            onChange('');
            field.current?.focus({ preventScroll: true });
          }}
        >
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <path d="m3 3 4 4m0-4-4 4" />
          </svg>
        </button>
      )}
    </GlassButton>
  );
}

export function Magnifier({ className }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle cx="6.9" cy="6.9" r="4.4" />
      <path d="m10.3 10.3 3.3 3.3" />
    </svg>
  );
}
