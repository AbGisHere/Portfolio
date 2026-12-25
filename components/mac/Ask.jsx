'use client';

import { useState } from 'react';
import GlassButton, { WindowGlass } from './GlassButton';
import styles from './Ask.module.css';

/**
 * (0.6.46) A row's password or PIN, asked under it (the CTF,
 * connections.js), in Control Centre's menus and Settings' panes: a field
 * and a button, a line when it's wrong, and once it's right, what the
 * network or the device says.
 */
export default function Ask({ ask, glass }) {
  const [value, setValue] = useState('');
  if (ask.text) return <p className={styles.askText}>{ask.text}</p>;
  return (
    <form
      className={styles.ask}
      onSubmit={e => {
        e.preventDefault();
        if (value.trim()) ask.onSubmit(value);
      }}
    >
      <input
        className={styles.askField}
        type={ask.pin ? 'text' : 'password'}
        inputMode={ask.pin ? 'numeric' : undefined}
        maxLength={ask.pin ? 4 : 64}
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder={ask.placeholder}
        aria-label={ask.placeholder}
        aria-invalid={ask.error ? true : undefined}
        autoComplete="off"
        spellCheck={false}
        autoFocus
      />
      <WindowGlass.Provider value={glass}>
        <GlassButton gold type="submit" className={styles.askGo} disabled={ask.busy}>
          {ask.pin ? 'Pair' : 'Join'}
        </GlassButton>
      </WindowGlass.Provider>
      {ask.error && <p className={styles.askError} role="alert">{ask.error}</p>}
    </form>
  );
}
