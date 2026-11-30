/**
 * Server-side mail for the site's own API routes (Node on Vercel).
 * Resend when RESEND_API_KEY is set; the Supabase Edge Functions keep their
 * own sender (supabase/functions/_shared/mailer.ts).
 */
import { getSecret } from 'astro:env/server';

function env(key: string): string {
  return (getSecret(key) ?? (import.meta.env as Record<string, string | undefined>)[key] ?? '').trim();
}

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

export const mailConfigured = () => !!env('RESEND_API_KEY') && !!env('EMAIL_FROM');

export async function sendMail(m: Mail): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const key = env('RESEND_API_KEY');
  const from = env('EMAIL_FROM');
  if (!key || !from) return { ok: false, error: 'mail-not-configured' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    return { ok: false, error: `resend-${res.status}: ${body.slice(0, 300)}` };
  }
  const data = (await res.json().catch(() => ({}))) as { id?: string };
  return { ok: true, id: data.id ?? null };
}
