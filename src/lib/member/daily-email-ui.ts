/**
 * Wellness Space → Life Rhythm and programs: the daily rhythm email switch.
 * Off by default. Turning it on saves the browser's time zone and, when Life
 * Rhythm knows where the member is today, that place (for sunrise times).
 */

interface Setting {
  enabled: boolean;
  sendHour: number;
  tz: string | null;
  place: { name: string; lat: number; lon: number } | null;
  hasProfile: boolean;
}

/** Where Life Rhythm → Today last placed the member (src/scripts/astro-controller.ts). */
const TODAY_PLACE_KEY = 'wfg_astro_today_place';

function todayPlace(): { name: string; lat: number; lon: number } | null {
  try {
    const raw = localStorage.getItem(TODAY_PLACE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { name?: string; latitude?: number; longitude?: number; source?: string };
    if (!p.name || typeof p.latitude !== 'number' || typeof p.longitude !== 'number' || p.source === 'birth') return null;
    return { name: p.name.slice(0, 160), lat: p.latitude, lon: p.longitude };
  } catch {
    return null;
  }
}

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;

async function call(token: string, method: 'GET' | 'PUT', body?: unknown): Promise<Setting> {
  const r = await fetch('/api/astro/daily-email', {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || data.error || `HTTP ${r.status}`);
  return data as Setting;
}

function render(root: HTMLElement, s: Setting) {
  const zone = s.enabled && s.tz ? s.tz : browserZone();
  const place = s.place ?? todayPlace();
  const hours = Array.from({ length: 17 }, (_, i) => i + 5)
    .map((h) => `<option value="${h}"${h === s.sendHour ? ' selected' : ''}>${hourLabel(h)}</option>`)
    .join('');
  root.innerHTML = `<div class="max-w-2xl rounded-xl border border-ink/[0.08] bg-white/80 p-7 shadow-sm shadow-ink/[0.03]">
    <label class="flex items-start gap-4 ${s.hasProfile ? 'cursor-pointer' : 'opacity-60'}">
      <input id="w-de-on" type="checkbox" class="mt-1 h-5 w-5 shrink-0 accent-[var(--color-secondary)]" ${s.enabled ? 'checked' : ''} ${s.hasProfile ? '' : 'disabled'} />
      <span>
        <span class="font-display block text-xl text-ink">Send me my Today each morning</span>
        <span class="mt-2 block text-sm leading-relaxed text-ink-600">One email a day with your Today from Life Rhythm: the kind of day it is for you, what to focus on, your key windows and your three Wellness Waves programs. It is made from the birth details you saved. Every email has a one-click unsubscribe link.</span>
      </span>
    </label>
    ${s.hasProfile ? '' : '<p class="mt-4 text-sm text-ink-600">Save your birth details in <a class="font-medium text-secondary underline underline-offset-4" href="/liferhythm#lr-intake">Life Rhythm</a> first.</p>'}
    <div class="mt-6 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center ${s.enabled ? '' : 'hidden'}" id="w-de-more">
      <label for="w-de-hour" class="text-sm font-medium text-ink">Arrives at</label>
      <div class="flex flex-wrap items-center gap-3">
        <select id="w-de-hour" class="input-wfg !w-auto">${hours}</select>
        <span class="text-sm text-ink-500">${esc(zone)}</span>
      </div>
      <span class="text-sm font-medium text-ink">Key windows for</span>
      <span class="text-sm text-ink-600">${place ? esc(place.name.split(',')[0]) : 'your birth place'} · <a class="text-secondary underline underline-offset-4" href="/liferhythm#lr-results">change it in Life Rhythm → Today</a>, then save here again</span>
    </div>
    <div class="mt-6 flex flex-wrap items-center gap-4 ${s.enabled ? '' : 'hidden'}" id="w-de-save-row">
      <button id="w-de-save" type="button" class="btn-primary inline-flex min-h-11 items-center justify-center px-6">Save</button>
    </div>
    <p id="w-de-status" class="mt-4 hidden text-sm" role="status"></p>
  </div>`;
}

export async function mountDailyEmail(root: HTMLElement, token: string): Promise<void> {
  let setting: Setting;
  try {
    setting = await call(token, 'GET');
  } catch (e) {
    root.innerHTML = `<p class="text-sm text-ink-600">The daily email setting could not be loaded just now. (${esc((e as Error).message)})</p>`;
    return;
  }
  render(root, setting);

  const status = (msg: string, ok: boolean) => {
    const el = root.querySelector<HTMLElement>('#w-de-status');
    if (!el) return;
    el.textContent = msg;
    el.className = `mt-4 text-sm ${ok ? 'text-ink-600' : 'text-red-800'}`;
  };

  const save = async (enabled: boolean) => {
    const hour = Number(root.querySelector<HTMLSelectElement>('#w-de-hour')?.value ?? setting.sendHour);
    try {
      setting = await call(token, 'PUT', { enabled, sendHour: hour, tz: browserZone(), place: todayPlace() ?? setting.place });
      render(root, setting);
      bind();
      status(enabled ? `Saved. Your first email arrives at ${hourLabel(setting.sendHour)} (${setting.tz}).` : 'The daily email is off.', true);
    } catch (e) {
      render(root, setting);
      bind();
      status((e as Error).message, false);
    }
  };

  const bind = () => {
    root.querySelector<HTMLInputElement>('#w-de-on')?.addEventListener('change', (ev) => void save((ev.target as HTMLInputElement).checked));
    root.querySelector<HTMLButtonElement>('#w-de-save')?.addEventListener('click', () => void save(true));
  };
  bind();
}
