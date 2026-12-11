/**
 * Rendering for "Ask a question" (prashna). Plain English in the normal view; every testimony, the
 * Tajika yogas and the KP judgement in the Pro view. Pure functions — no state, no network.
 */
import type { PrashnaResult, PrashnaTopicId } from '../lib/astro-engine/index.ts';
import { ASK_LEVEL, ASK_CONFIDENCE } from '../lib/astro-copy.ts';
import { esc, kv, list, proBlock, table } from './astro-ui.ts';

export const ASK_HISTORY_KEY = 'wfg_lr_questions';

export interface AskRecord {
  id: string;
  q: string;
  /** ISO time the question was first asked — the chart is always re-cast for this moment. */
  at: string;
  lat: number;
  lon: number;
  tz: string;
  place: string;
  topic: PrashnaTopicId | '';
  kp?: number;
  level: 'green' | 'amber' | 'red';
  timingAt?: string;
  outcome?: 'yes' | 'partly' | 'no' | 'open';
}

export const ASK_OUTCOMES: Array<{ id: NonNullable<AskRecord['outcome']>; label: string }> = [
  { id: 'yes', label: 'It happened' },
  { id: 'partly', label: 'Partly' },
  { id: 'no', label: 'It didn’t' },
  { id: 'open', label: 'Still open' },
];

export function timeAgo(d: Date): string {
  const m = Math.round((Date.now() - d.getTime()) / 60_000);
  if (m < 2) return 'a moment ago';
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  return h === 1 ? 'an hour ago' : `${h} hours ago`;
}

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

export function prashnaAnswerHtml(r: PrashnaResult, opts: { note?: string; timeZone?: string; place?: string } = {}): string {
  const lvl = ASK_LEVEL[r.level];
  const conf = ASK_CONFIDENCE[r.confidence];
  const byWeight = (a: { weight: number }, b: { weight: number }) => Math.abs(b.weight) - Math.abs(a.weight);
  const forT = r.testimonies.filter((t) => t.side === 'for').sort(byWeight).slice(0, 4);
  const againstT = r.testimonies.filter((t) => t.side === 'against').sort(byWeight).slice(0, 4);
  const neutral = r.testimonies.filter((t) => t.side === 'neutral');
  const asked = r.queryTime.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: opts.timeZone });

  const readAs = `<p class="mt-3 text-sm text-ink-500">${r.topicReading.overridden ? 'You set the topic: ' : 'We read this as: '}<strong class="font-medium text-ink">${esc(r.topic.label)}</strong>${
    !r.topicReading.overridden && r.topicReading.matched.length ? ` (from “${esc(r.topicReading.matched.slice(0, 3).join('”, “'))}”)` : ''
  }${
    r.topicReading.alternative && !r.topicReading.overridden
      ? ` · <button type="button" class="underline" data-ask-alt="${r.topicReading.alternative.id}">Or is it about ${esc(r.topicReading.alternative.label.toLowerCase())}?</button>`
      : ''
  }${!r.topicReading.matched.length && !r.topicReading.overridden ? ' — choose a topic above for a more precise reading.' : ''}</p>`;

  const sideList = (items: typeof forT, empty: string) =>
    items.length ? list(items.map((t) => t.plain)) : `<p class="mt-3 text-[0.9375rem] text-ink-500">${esc(empty)}</p>`;

  const contact = r.contact
    ? `${r.contact.kind === 'ithasala' ? `Ithasala (${r.contact.grade})` : 'Ishrafa'} ${r.contact.fast}→${r.contact.slow}, ${r.contact.aspect.name}, ${r.contact.orbNow.toFixed(2)}° of ${r.contact.orbAllowed}°`
    : 'None within orb';
  const sig = (s: PrashnaResult['querent']) =>
    `${esc(s.planet)} · ${esc(s.sign)} ${esc(s.degree)} · ${ord(s.house)} · ${esc(s.notes.join(', '))} · <em>${s.strength}</em>`;

  const pro = proBlock(
    kv([
      ['Prashna lagna', `${esc(r.lagna.sign)} ${esc(r.lagna.degree)} · lord ${esc(r.lagna.lord)}`],
      [r.sameLord ? 'Querent (Moon, co-significator)' : 'Querent (lagna lord)', sig(r.querent)],
      [`Matter (lord of ${ord(r.topic.house)}, ${esc(r.matter.houseSign)})`, sig(r.matter)],
      ['Moon', `${sig(r.moon)} · ${r.moon.waxing ? 'waxing' : 'waning'}${r.moon.voidOfCourse ? ' · void' : ''}`],
      ['Main contact', esc(contact)],
      ['Tajika yogas', esc(r.yogas.length ? r.yogas.join(', ') : 'none')],
      ['Perfection', esc(r.timing.pro)],
      ['KP', `${ord(r.kp.cusp)} cusp sub lord ${esc(r.kp.cuspSubLord)} (star ${esc(r.kp.subLordStarLord)}) → <em>${r.kp.verdict}</em>${r.kp.basis === 'number' ? ` · number ${r.kp.horaryNumber}` : ''}${r.kp.numberFellBack ? ' · number’s degree does not rise here; moment chart used' : ''}`],
      ['KP ruling planets', esc(r.kp.ruling.ordered.join(', '))],
      ['Score', `${r.score} · ${r.level} · methods ${r.confidence}`],
    ]) +
      `<div class="mt-4">${table(
        ['Method', 'Testimony', 'Weight'],
        r.testimonies.map((t) => [esc(t.method), esc(t.pro), `${t.weight > 0 ? '+' : ''}${t.weight}`])
      )}</div>`,
    'Pro detail · Prashna (Tajika + KP)'
  );

  return `
    <div class="lr-answer">
      ${opts.note ? `<p class="mb-4 rounded-xl bg-warm-cream p-3 text-sm text-charcoal">${esc(opts.note)}</p>` : ''}
      <p class="text-sm italic text-ink-500">“${esc(r.question)}” · asked ${esc(asked)}${opts.place ? ` in ${esc(opts.place)}` : ''}</p>
      ${readAs}
      <div class="mt-4 flex items-center gap-3"><span class="lr-signal" data-level="${r.level}" aria-hidden="true"><i></i><i></i><i></i></span><span class="lr-label-sm">${esc(lvl.label)} · ${esc(conf.label)}</span></div>
      <p class="lr-h2 mt-3">${esc(lvl.headline)}</p>
      <p class="lr-sub max-w-2xl">${esc(lvl.body)} ${esc(conf.text)}</p>
      <div class="mt-6 grid gap-5 md:grid-cols-2">
        <div class="lr-card-quiet"><p class="lr-label-sm">What points towards yes</p>${sideList(forT, 'Nothing clearly in favour yet.')}</div>
        <div class="lr-card-quiet"><p class="lr-label-sm">What holds it back</p>${sideList(againstT, 'Nothing clearly against it.')}</div>
      </div>
      ${neutral.length ? `<p class="mt-4 text-[0.9375rem] text-charcoal">${esc(neutral.map((t) => t.plain).join(' '))}</p>` : ''}
      <div class="mt-6 grid gap-5 md:grid-cols-2">
        <div class="rounded-xl bg-muted-bg p-4"><p class="lr-label-sm">Timing</p><p class="mt-1.5 text-[0.9375rem] text-ink">${esc(r.timing.plain)}</p></div>
        <div><p class="lr-label-sm">Sensible next steps</p>${list(r.topic.steps)}</div>
      </div>
      ${r.cautions.length ? `<div class="mt-5 rounded-xl bg-warm-cream p-4"><p class="lr-label-sm">Keep in mind</p>${list(r.cautions.map((c) => c.plain))}</div>` : ''}
      ${r.natalContext ? `<p class="mt-5 text-[0.9375rem] text-charcoal"><strong class="font-medium">Your own chart:</strong> ${esc(r.natalContext.plain)}</p>` : ''}
      <p class="mt-6 text-xs leading-relaxed text-ink-500">A traditional reading of the moment you asked — a prompt for reflection, not a prediction or advice. You know your situation best.</p>
      ${pro}
    </div>`;
}
