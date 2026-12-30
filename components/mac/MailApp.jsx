'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { setControls } from './appControls';
import GlassButton from './GlassButton';
import { composing } from './typed';
import styles from './MailApp.module.css';

/**
 * (0.6.26) Mail: a new message to the owner that really sends
 * (app/api/mail). Asks only for what a reply needs: an email and a message;
 * name and subject optional. `website` is a honeypot, hidden from people.
 * Send is real gold glass (GlassButton.jsx).
 */

const ERRORS = {
  email: 'That email address doesn’t look right.',
  message: 'Write a message first.',
  'too-long': 'That’s a little long. Try trimming it.',
  rate: 'That’s a few messages already. Try again in an hour.',
  unconfigured: 'Mail isn’t set up on this server yet.',
};
/** The public address (it forwards to the owner); shown on the To chip. */
const ADDRESS = 'hello@abgupta.me';
const FALLBACK = 'It didn’t send. Try again in a moment.';

export default memo(function MailApp() {
  const opened = useRef(Date.now());
  const [state, setState] = useState('idle'); // idle | sending | sent
  const [error, setError] = useState('');
  const form = useRef(null);
  const field = name => () => form.current?.elements[name]?.focus();
  const fresh = () => {
    form.current?.reset();
    opened.current = Date.now();
    setError('');
    setState('idle');
  };

  // (0.6.28) What the menu bar's File, Edit, Message and Help menus run.
  useEffect(() => {
    setControls('mail', {
      state,
      newMessage: fresh,
      send: () => form.current?.requestSubmit(),
      clear: () => {
        if (form.current) form.current.elements.message.value = '';
        field('message')();
      },
      focusFrom: field('email'),
      focusSubject: field('subject'),
      focusMessage: field('message'),
    });
  });
  useEffect(() => () => setControls('mail', null), []);

  const send = async e => {
    e.preventDefault();
    if (state === 'sending') return;
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form);
    body.elapsed = Date.now() - opened.current;
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/mail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error);
      setState('sent');
    } catch (err) {
      setError(ERRORS[err.message] || FALLBACK);
      setState('idle');
    }
  };

  if (state === 'sent') {
    return (
      <div className={styles.sent} role="status">
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.sentMark}>
          <path d="M3 11.5 21 3l-6.5 18-3.2-7.3z" />
          <path d="m11.3 13.7 4-4" />
        </svg>
        <p className={styles.sentTitle}>Sent</p>
        <p className={styles.sentNote}>Thanks. Abhinav will reply to the address you gave.</p>
        <GlassButton gold onClick={fresh}>New message</GlassButton>
      </div>
    );
  }

  const busy = state === 'sending';
  // Return goes to the next field, as in a mail app, rather than sending what
  // isn't written yet; ⌘ or Ctrl with it sends, from anywhere.
  const onKey = e => {
    if (e.key !== 'Enter' || composing(e)) return;
    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      form.current.requestSubmit();
      return;
    }
    const next = { email: 'name', name: 'subject', subject: 'message' }[e.target.name];
    if (!next) return;
    e.preventDefault();
    field(next)();
  };
  return (
    <form ref={form} className={styles.form} onSubmit={send} onKeyDown={onKey} aria-label="New message to Abhinav">
      <div className={styles.row}>
        <span className={styles.label}>To:</span>
        <a className={styles.to} href={`mailto:${ADDRESS}`} title={`Email ${ADDRESS} directly`}>
          {/* The AbG seal, About's. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.face} src="/apple-icon.png" alt="" draggable={false} />
          <span className={styles.who}>
            <span className={styles.name}>Abhinav Gupta</span>
            <span className={styles.address}>{ADDRESS}</span>
          </span>
        </a>
      </div>
      <label className={styles.row}>
        <span className={styles.label}>From:</span>
        <input name="email" type="email" required maxLength={254} autoComplete="email" enterKeyHint="next" placeholder="you@example.com" disabled={busy} />
      </label>
      <label className={styles.row}>
        <span className={styles.label}>Name:</span>
        <input name="name" maxLength={100} autoComplete="name" autoCapitalize="words" enterKeyHint="next" dir="auto" placeholder="Optional" disabled={busy} />
      </label>
      <label className={styles.row}>
        <span className={styles.label}>Subject:</span>
        <input name="subject" maxLength={150} enterKeyHint="next" dir="auto" placeholder="Optional" disabled={busy} />
      </label>
      <div className={styles.trap} aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <textarea name="message" className={styles.message} required maxLength={5000} dir="auto" aria-label="Message" placeholder="Say hello…" disabled={busy} />
      <div className={styles.foot}>
        <p className={styles.note}>
          {error ? (
            <span className={styles.error} role="alert">{error}</span>
          ) : (
            'Your email is used only to reply to you. Nothing is stored or shared.'
          )}
        </p>
        <GlassButton gold type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send'}
        </GlassButton>
      </div>
    </form>
  );
});
