/**
 * (0.6.26) The OS's Mail app sends through here: one message to the owner,
 * delivered by Resend's HTTP API (no SDK), with the visitor as reply-to.
 * Nothing is stored. Spam guards, none needing a third party: a honeypot
 * field, a minimum time on the form, a same-origin check and a per-IP limit
 * (best effort: in memory, per server instance).
 *
 * Env: RESEND_API_KEY (required to send), MAIL_TO (default hello@abgupta.me),
 * MAIL_FROM (a sender on a domain verified in Resend).
 */

import { clean, shows } from '../../../components/mac/typed';

const TO = process.env.MAIL_TO || 'hello@abgupta.me';
const FROM = process.env.MAIL_FROM || 'Portfolio Mail <mail@abgupta.me>';
const LIMIT = 5; // messages per IP per window
const WINDOW_MS = 60 * 60 * 1000;
const MIN_FILL_MS = 3000;
const MAX = { name: 100, subject: 150, message: 5000, email: 254 };
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

const MAX_HITS = 5000;
const hits = new Map();

function limited(ip, now) {
  for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  const h = hits.get(ip);
  if (!h) {
    while (hits.size >= MAX_HITS) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
    hits.set(ip, { start: now, n: 1 });
    return false;
  }
  return ++h.n > LIMIT;
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
// Cut one over, so what's too long is still seen to be.
const take = (v, max) => (typeof v === 'string' ? clean(v).trim().slice(0, max + 1) : '');

export async function POST(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host) {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      return json({ error: 'forbidden' }, 403);
    }
    if (originHost !== host) return json({ error: 'forbidden' }, 403);
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'bad-request' }, 400);
  }

  // Bots: pretend it went, so they don't retry.
  if (data.website || !(Number(data.elapsed) >= MIN_FILL_MS)) return json({ ok: true });

  const name = take(data.name, MAX.name).replace(/\s+/g, ' ');
  const email = take(data.email, MAX.email);
  const subject = take(data.subject, MAX.subject).replace(/\s+/g, ' ');
  const message = take(data.message, MAX.message);
  if (!EMAIL.test(email) || email.length > MAX.email) return json({ error: 'email' }, 422);
  if (!shows(message)) return json({ error: 'message' }, 422);
  if (message.length > MAX.message || name.length > MAX.name || subject.length > MAX.subject) return json({ error: 'too-long' }, 422);

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'local';
  if (limited(ip, Date.now())) return json({ error: 'rate' }, 429);

  const key = process.env.RESEND_API_KEY;
  if (!key) return json({ error: 'unconfigured' }, 503);

  const from = name ? `${name} <${email}>` : email;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [TO],
      reply_to: email,
      subject: subject ? `${subject} (via the portfolio)` : `A message from ${name || email}`,
      text: `From: ${from}\n\n${message}\n`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!res?.ok) return json({ error: 'send' }, 502);
  return json({ ok: true });
}
