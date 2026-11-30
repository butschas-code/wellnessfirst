/**
 * Unsubscribe from the daily rhythm email by token (no sign-in needed).
 *
 *   POST ?t=<token>  turns the email off. Used by mail clients' one-click
 *                    unsubscribe (RFC 8058) and by the form on /unsubscribe.
 *   GET  ?t=<token>  only shows the /unsubscribe page; link scanners open
 *                    links, so a GET never unsubscribes anyone.
 */
import type { APIRoute } from 'astro';
import { fail, json, serviceClient } from '@/lib/sound/server';

export const prerender = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function tokenFrom(request: Request, url: URL): Promise<string> {
  const q = url.searchParams.get('t');
  if (q) return q;
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    const t = form?.get('t');
    if (typeof t === 'string') return t;
  }
  return '';
}

export const GET: APIRoute = ({ url, redirect }) => {
  const t = url.searchParams.get('t') ?? '';
  return redirect(`/unsubscribe${UUID.test(t) ? `?t=${encodeURIComponent(t)}` : ''}`, 303);
};

export const POST: APIRoute = async ({ request, url, redirect }) => {
  const t = await tokenFrom(request, url);
  const fromForm = (request.headers.get('accept') ?? '').includes('text/html');
  if (!UUID.test(t)) return fromForm ? redirect('/unsubscribe?error=1', 303) : fail(400, 'bad-token');
  const db = serviceClient();
  if (!db) return fromForm ? redirect('/unsubscribe?error=1', 303) : fail(503, 'no-service-key');
  const { error } = await db.from('daily_rhythm_email').update({ enabled: false }).eq('unsubscribe_token', t);
  if (error) {
    console.error('unsubscribe failed', error.message);
    return fromForm ? redirect('/unsubscribe?error=1', 303) : fail(500, 'unsubscribe-failed');
  }
  // Same answer whether or not the token matched, so tokens cannot be probed.
  return fromForm ? redirect('/unsubscribe?done=1', 303) : json({ ok: true });
};
