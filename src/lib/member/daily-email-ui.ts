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
  /** Simple or Pro, like Life Rhythm's view switch. Null until first saved. */
  view: 'simple' | 'pro' | null;
  hasProfile: boolean;
}

/** Life Rhythm's own view switch (src/scripts/astro-ui.ts MODE_KEY): the default for the email. */
const MODE_KEY = 'wfg_astro_view_mode';
function lifeRhythmView(): 'simple' | 'pro' {
  try {
    return localStorage.getItem(MODE_KEY)?.replace(/"/g, '') === 'pro' ? 'pro' : 'simple';
  } catch {
    return 'simple';
  }
}
const viewOf = (s: Setting) => s.view ?? lifeRhythmView();

/** Simple / Pro switch. `dark` for the navy card. */
function viewSwitch(current: 'simple' | 'pro', dark = false): string {
  const opt = (v: 'simple' | 'pro', label: string) => {
    const on = current === v;
    const tone = dark
      ? on ? 'bg-white text-ink' : 'text-white/80 hover:text-white'
      : on ? 'bg-primary text-white' : 'text-ink-600 hover:text-ink';
    return `<label class="cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium ${tone}"><input type="radio" name="w-de-view" value="${v}" class="sr-only" ${on ? 'checked' : ''}/>${label}</label>`;
  };
  return `<span role="radiogroup" aria-label="Email style" class="inline-flex rounded-full p-1 ${dark ? 'bg-white/10 ring-1 ring-white/15' : 'bg-ink/[0.05]'}">${opt('simple', 'Simple')}${opt('pro', 'Pro')}</span>`;
}
const VIEW_HELP = 'Simple is plain language. Pro adds the astrology behind it: nakshatra, muhurta names, the day score and the Panchang.';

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
      <span class="text-sm font-medium text-ink">Style</span>
      <div><div class="flex flex-wrap items-center gap-3">${viewSwitch(viewOf(s))}</div><p class="mt-2 text-xs leading-relaxed text-ink-500">${VIEW_HELP}</p></div>
    </div>
    <div class="mt-6 flex flex-wrap items-center gap-4 ${s.enabled ? '' : 'hidden'}" id="w-de-save-row">
      <button id="w-de-save" type="button" class="btn-primary inline-flex min-h-11 items-center justify-center px-6">Save</button>
    </div>
    <p id="w-de-status" class="mt-4 hidden text-sm" role="status"></p>
  </div>`;
}

/** The featured card on the Wellness Space overview: an invitation when off, a status line when on. */
function renderFeature(root: HTMLElement, s: Setting) {
  const zone = s.enabled && s.tz ? s.tz : browserZone();
  const place = s.place ?? todayPlace();
  const hours = Array.from({ length: 17 }, (_, i) => i + 5)
    .map((h) => `<option value="${h}"${h === s.sendHour ? ' selected' : ''}>${hourLabel(h)}</option>`)
    .join('');
  const select = `<select id="w-de-hour" aria-label="Arrives at" class="rounded-full border border-current/20 bg-white/95 px-3 py-1.5 text-sm text-ink">${hours}</select>`;
  if (s.enabled) {
    root.innerHTML = `<div class="rounded-2xl border border-secondary/30 bg-[color-mix(in_srgb,var(--color-secondary)_10%,#fff)] px-6 py-5 sm:px-8">
      <div class="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div class="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-white"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
          <div class="min-w-0">
            <p class="font-display text-xl text-ink">Your daily email is on</p>
            <p class="mt-1 text-sm text-ink-600">Your Today arrives each morning, with key windows for ${place ? esc(place.name.split(',')[0]) : 'your birth place'}.</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3 text-sm text-ink-600">
          <label for="w-de-hour">Arrives at</label>${select}<span>${esc(zone)}</span>
          ${viewSwitch(viewOf(s))}
          <button id="w-de-save" type="button" class="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white">Save</button>
          <button id="w-de-off" type="button" class="text-sm text-ink-500 underline underline-offset-4">Turn off</button>
        </div>
      </div>
      <p id="w-de-status" class="mt-3 hidden text-sm" role="status"></p>
    </div>`;
    return;
  }
  const bits = ['The kind of day it is for you', 'What to focus on, what to keep off your plate', 'Your key windows from the real sunrise', 'Your three Wellness Waves programs'];
  root.innerHTML = `<div class="overflow-hidden rounded-2xl bg-primary text-white shadow-lg shadow-ink/10" style="background-image:linear-gradient(150deg,#0a2334 0%,#123a52 65%,#2f5a5f 100%)">
    <div class="grid gap-8 px-6 py-8 sm:px-10 sm:py-10 md:grid-cols-[1.25fr_1fr] md:items-center">
      <div>
        <p class="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-accent">New · Daily email</p>
        <h2 class="font-display mt-3 text-[1.75rem] leading-tight tracking-tight sm:text-[2rem]">Your Today, in your inbox each morning</h2>
        <p class="mt-4 max-w-xl text-[0.98rem] leading-relaxed text-white/80">A short, personal read made from your birth details and today’s sky, so you know the shape of your day before it starts.</p>
        <ul class="mt-5 grid gap-2 text-sm text-white/85 sm:grid-cols-2">${bits.map((b) => `<li class="flex gap-2"><span aria-hidden="true" class="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"></span>${b}</li>`).join('')}</ul>
      </div>
      <div class="rounded-xl bg-white/[0.07] p-5 ring-1 ring-white/10 sm:p-6">
        ${
          s.hasProfile
            ? `<div class="flex flex-wrap items-center gap-3 text-sm text-white/85"><label for="w-de-hour">Arrives at</label>${select}<span class="text-white/60">${esc(zone)}</span></div>
        <div class="mt-4 flex flex-wrap items-center gap-3 text-sm text-white/85"><span>Style</span>${viewSwitch(viewOf(s), true)}</div>
        <p class="mt-2 text-xs leading-relaxed text-white/55">${VIEW_HELP}</p>
        <button id="w-de-on-btn" type="button" class="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-secondary px-6 text-[0.95rem] font-semibold text-white hover:bg-secondary-hover">Turn on my daily email</button>
        <p class="mt-3 text-xs leading-relaxed text-white/60">One email a day. Every email has a one-click unsubscribe link, and you can turn it off here any time.</p>`
            : `<p class="text-sm leading-relaxed text-white/85">It is made from your birth details. Save them in Life Rhythm first, then turn it on here.</p>
        <a href="/liferhythm#lr-intake" class="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-secondary px-6 text-[0.95rem] font-semibold text-white hover:bg-secondary-hover">Add your birth details</a>`
        }
        <p id="w-de-status" class="mt-3 hidden text-sm" role="status"></p>
      </div>
    </div>
  </div>`;
}

export async function mountDailyEmail(root: HTMLElement, token: string, opts: { variant?: 'full' | 'feature' } = {}): Promise<void> {
  const draw = opts.variant === 'feature' ? renderFeature : render;
  let setting: Setting;
  try {
    setting = await call(token, 'GET');
  } catch (e) {
    root.innerHTML = opts.variant === 'feature' ? '' : `<p class="text-sm text-ink-600">The daily email setting could not be loaded just now. (${esc((e as Error).message)})</p>`;
    return;
  }
  draw(root, setting);

  const status = (msg: string, ok: boolean) => {
    const el = root.querySelector<HTMLElement>('#w-de-status');
    if (!el) return;
    el.textContent = msg;
    const tone = opts.variant === 'feature' && !setting.enabled ? (ok ? 'text-white/80' : 'text-amber-200') : ok ? 'text-ink-600' : 'text-red-800';
    el.className = `mt-3 text-sm ${tone}`;
  };

  const save = async (enabled: boolean) => {
    const hour = Number(root.querySelector<HTMLSelectElement>('#w-de-hour')?.value ?? setting.sendHour);
    try {
      const picked = root.querySelector<HTMLInputElement>('input[name="w-de-view"]:checked')?.value;
      const view = picked === 'pro' || picked === 'simple' ? picked : viewOf(setting);
      setting = await call(token, 'PUT', { enabled, sendHour: hour, tz: browserZone(), view, place: todayPlace() ?? setting.place });
      draw(root, setting);
      bind();
      status(enabled ? `Saved. Your next email arrives at ${hourLabel(setting.sendHour)} (${setting.tz}).` : 'The daily email is off.', true);
    } catch (e) {
      draw(root, setting);
      bind();
      status((e as Error).message, false);
    }
  };

  // Picking Simple / Pro only redraws the switch; Save (or the switch on the full page) stores it.
  const bindViews = () =>
    root.querySelectorAll<HTMLInputElement>('input[name="w-de-view"]').forEach((r) =>
      r.addEventListener('change', () => {
        const group = r.closest('[role="radiogroup"]');
        if (group) group.outerHTML = viewSwitch(r.value as 'simple' | 'pro', !!r.closest('.bg-primary'));
        bindViews();
      })
    );

  const bind = () => {
    bindViews();
    root.querySelector<HTMLInputElement>('#w-de-on')?.addEventListener('change', (ev) => void save((ev.target as HTMLInputElement).checked));
    root.querySelector<HTMLButtonElement>('#w-de-on-btn')?.addEventListener('click', () => void save(true));
    root.querySelector<HTMLButtonElement>('#w-de-save')?.addEventListener('click', () => void save(true));
    root.querySelector<HTMLButtonElement>('#w-de-off')?.addEventListener('click', () => void save(false));
  };
  bind();
}
