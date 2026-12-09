/**
 * Daily rhythm email: the member's Today from Life Rhythm, as an email.
 *
 * Built around what makes today different (day-guide.ts): the Moon's nakshatra gives
 * the headline and what the day means for work, people, body and mind; the member's own
 * Tarabala, Chandrabala, Moon life area and the Moon's phase sit on top. Plus the key
 * windows from the real sunrise where the member is, news worth knowing (a planet
 * changing, Full or New Moon), and today's three Wellness Waves programs.
 *
 * Pure and deterministic: the same profile, day and place give the same email.
 * Copy follows the site's rules: timing and pacing, no promises about health.
 */
import { calculateGocharaTransits, calculateJanamKundli, calculatePanchang, calculateTimedChoghadiya } from '../astro-engine/index.ts';
import * as C from '../astro-content.ts';
import { HOURS } from '../astro-copy.ts';
import * as I from '../astro-insights.ts';
import { nakshatraDay, upcomingShifts, weekAhead } from '../astro-today.ts';
import { birthInstant, computeSignals, localNoon } from '../sound/signals.ts';
import { buildProgramSet } from '../sound/programs.ts';
import type { BirthProfile } from '../sound/profile.ts';
import * as G from './day-guide.ts';
import * as V from './variety.ts';

export interface EmailPlace {
  name: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface DailyEmailInput {
  profile: BirthProfile;
  /** Name on the birth details (or the account), for the greeting. */
  name: string | null;
  /** The member's local calendar day, YYYY-MM-DD, in place.tz. */
  date: string;
  place: EmailPlace;
  siteUrl: string;
  unsubscribeUrl: string;
  /** The member's local hour when the email goes out, for the greeting. Default 7. */
  hour?: number;
  /**
   * Same as Life Rhythm's view switch. 'simple' (default): plain language only.
   * 'pro': adds the technical basis (nakshatra, muhurta names, score, Panchang).
   */
  view?: 'simple' | 'pro';
}

export interface DailyEmail {
  subject: string;
  html: string;
  text: string;
  /** What the email says, for tests and logs. */
  summary: { level: 'good' | 'steady' | 'light'; headline: string; programs: string[] };
}

const SLOT_LABEL = { morning: 'Morning', midday: 'Midday', evening: 'Evening' } as const;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function clock(d: Date, tz: string): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz });
}

export function buildDailyEmail(input: DailyEmailInput): DailyEmail {
  const { profile, date, place } = input;
  const site = input.siteUrl.replace(/\/$/, '');
  // Local noon: inside today's sunrise-to-sunset, so the day's windows and Moon are today's.
  const at = localNoon(date, place.tz);

  const chart = calculateJanamKundli({
    date: birthInstant(profile),
    latitude: profile.lat,
    longitude: profile.lon,
    timezone: profile.tzOffsetHours,
    targetDate: at,
  });
  const panchang = calculatePanchang(at, place.lat, place.lon, place.tz);
  const gochara = calculateGocharaTransits(chart, at);
  const day = I.dayInsight(chart, at, gochara.generalTransitTone);
  const kind = nakshatraDay(panchang.nakshatra.name);
  const pro = input.view === 'pro';
  const dayNo = V.dayIndex(date);

  /* What today is about. The Moon's nakshatra changes about daily, so the guide gives each
     day of its 27-day round its own headline and its own line for work, people, body and
     mind. The member's own signals sit on top: how today treats them (tara), their mood
     (Chandrabala), the life area the Moon lights up for them, and the Moon's phase. */
  const guide = G.guideFor(panchang.nakshatra.name);
  // A slow Moon can sit in the same nakshatra two days running: then say it is day two.
  const prevAt = new Date(at.getTime() - 86_400_000);
  const secondDay = calculatePanchang(prevAt, place.lat, place.lon, place.tz).nakshatra.name === panchang.nakshatra.name
    ? G.SECOND_DAY[kind.name.match(/“(\w+)”/)?.[1] ?? 'mixed'] ?? G.SECOND_DAY.mixed
    : null;
  const tara = G.TARA_STANCE[day.taraName] ?? G.TARA_STANCE.Mitra;
  const phase = G.moonPhase(panchang.tithi.number);
  const headline = secondDay ? `${guide.title}, day two` : guide.title;
  // 'a “sharp” day' → 'A “sharp” day'
  const kindLine = cap(kind.name);

  const solar = panchang.solarDay!;
  const mu = panchang.muhuratTimes!;
  const slots = calculateTimedChoghadiya(solar);
  const people = slots.find((s) => s.isDay && (s.name === 'Shubh' || s.name === 'Amrit' || s.name === 'Labh'));
  const t = (d: Date) => clock(d, place.tz);
  const windows = [
    { start: mu.abhijitMuhurat.start, kicker: 'Best for decisions', when: `${t(mu.abhijitMuhurat.start)} – ${t(mu.abhijitMuhurat.end)}`, text: V.pick(V.WINDOW_TEXT.decide, dayNo), tech: 'Abhijit muhurta (8th of 15 daytime muhurtas)', caution: false },
    ...(people ? [{ start: people.start, kicker: HOURS[people.name].label, when: `${t(people.start)} – ${t(people.end)}`, text: `${HOURS[people.name].tip}.`, tech: `${people.name} choghadiya`, caution: false }] : []),
    { start: mu.rahuKalam.start, kicker: 'Avoid new starts', when: `${t(mu.rahuKalam.start)} – ${t(mu.rahuKalam.end)}`, text: V.pick(V.WINDOW_TEXT.avoid, dayNo, 1), tech: `Rahu Kalam (octant ${['8', '2', '7', '5', '6', '4', '3'][solar.weekday]} of daytime)`, caution: true },
  ].sort((a, b) => a.start.getTime() - b.start.getTime());

  // The bigger picture moves over weeks: only on Mondays and on the day it shifts.
  const toneKey = (tone: string) => (tone === 'Highly Supportive' ? 'up' : tone === 'Challenging / Preservative' ? 'down' : 'mixed');
  const prevTone = calculateGocharaTransits(chart, prevAt).generalTransitTone;
  const biggerMoved = toneKey(prevTone) !== toneKey(gochara.generalTransitTone);
  const bigger = biggerMoved || solar.weekday === 1 ? V.pick(V.BIGGER[toneKey(gochara.generalTransitTone)], Math.floor(dayNo / 7)) : '';

  // The brief: what the day is, how it treats you, and (now and then) the slow background.
  const brief = [secondDay ? 'Yesterday’s theme carries on for a second day, so build on what you started.' : guide.essence, tara.stance, bigger].filter(Boolean).join(' ');
  const g = secondDay ?? guide;

  // Across your life. Mood (Chandrabala) colours People and Mind; the phase closes Mind.
  const area = V.pick(G.AREA_ACTION[day.moonArea.house] ?? G.AREA_ACTION[6], dayNo);
  const levels: Array<{ k: string; v: string }> = [
    // On a difficult tara the day's theme still holds, at a smaller scale.
    { k: 'Work', v: tara.caution ? `${g.work} Keep the scale modest today.` : g.work },
    { k: 'People', v: day.chandraGood ? g.people : `${g.people} Moods are more sensitive than usual, so choose your moment.` },
    { k: 'Body', v: g.body },
    // The phase moves slowly: mention it only on the days it turns.
    { k: 'Mind', v: [1, 8, 15, 16, 23, 30].includes(panchang.tithi.number) ? `${g.mind} ${phase.line}` : g.mind },
    { k: `For you: ${day.moonArea.name}`, v: area.text },
  ];

  // Skip: only what today itself warns about, so the list is short on easy days.
  const skip = [
    guide.skip,
    ...(tara.caution ? [tara.caution] : []),
    ...(!day.chandraGood && !tara.caution ? [{ label: 'Touchy conversations', text: 'Moods run sensitive today. Save the difficult talk for a calmer day.' }] : []),
  ];

  const programs = buildProgramSet('today', computeSignals(profile, date, place.tz), profile).map((p) => ({
    slot: p.slot ? SLOT_LABEL[p.slot] : 'Today',
    name: p.name,
  }));

  /* Worth knowing: only when there is news (a planet changing today or tomorrow, a Full or
     New Moon) or, now and then, a clearly better day coming up. No filler. */
  const weekdayOf = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: place.tz });
  const highlight = ((): { kicker: string; title: string; text: string; tech?: string; news: boolean } | null => {
    const shift = upcomingShifts(chart, new Date(at.getTime() - 86_400_000), 2)[0];
    if (shift) {
      const today = shift.date.getTime() - at.getTime() < 12 * 3_600_000;
      return { kicker: today ? 'Starts today' : 'Starts tomorrow', title: shift.title, text: shift.text, tech: shift.pro, news: today };
    }
    const tithi = panchang.tithi.number;
    if (tithi === 14 || tithi === 15) {
      return { kicker: tithi === 15 ? 'Full Moon today' : 'Full Moon tomorrow', title: 'A time for completion', text: 'Traditionally the Full Moon marks a high point: good for finishing, sharing and celebrating. Energy can run high, so keep big confrontations for another day.', tech: `${panchang.tithi.name} tithi, ${panchang.tithi.paksha} paksha.`, news: tithi === 15 };
    }
    if (tithi === 29 || tithi === 30) {
      return { kicker: tithi === 30 ? 'New Moon today' : 'New Moon tomorrow', title: 'A natural reset', text: 'Traditionally the New Moon is a quiet turning point: better for rest, clearing out and setting intentions than for pushing hard. Plant the idea now and act on it in the days after.', tech: `${panchang.tithi.name} tithi, ${panchang.tithi.paksha} paksha.`, news: tithi === 30 };
    }
    if (day.level !== 'good' && dayNo % 2 === 0) {
      const ahead = weekAhead(chart, new Date(at.getTime() + 86_400_000), { latitude: place.lat, longitude: place.lon, timeZone: place.tz }).slice(0, 6);
      const best = ahead.reduce((a, b) => (b.score > a.score ? b : a), ahead[0]);
      if (best && best.score >= day.score + 15) {
        return { kicker: 'Looking ahead', title: `Save the big things for ${weekdayOf(best.date)}`, text: `${weekdayOf(best.date)} looks clearly stronger for you than today. If something important can wait, let it. ${weekdayOf(best.date)} is good for ${best.goodFor}.`, tech: `${best.score}/100 vs ${day.score}/100 today, Moon in ${best.nakshatra}.`, news: false };
      }
    }
    return null;
  })();

  const dateLabel = at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: place.tz });
  const town = place.name.split(',')[0];
  const greetingName = input.name?.trim();
  const outlook = tara.outlook;
  const subjectTail = highlight?.news ? `${highlight.title} — ${highlight.kicker.replace(/^Starts/, 'starts')}` : headline;
  const subject = `${dateLabel}: ${subjectTail}`.replace(/: (.)/, (_, c: string) => `: ${c.toUpperCase()}`);
  const links = {
    today: `${site}/liferhythm#lr-results`,
    programs: `${site}/sound?programs=for-you`,
    settings: `${site}/my-wellness-space/rhythm#daily-email`,
  };

  /* ───────────── HTML (inline styles, table layout for mail clients) ─────────────
     Reads like a short morning article: masthead, a cover with the day's headline,
     a personal greeting, the day in prose, two side-by-side lists, the windows as a
     timeline, the programs as their own card, a sign-off and a quiet footer. */
  const NAVY = '#0a2334';
  const SAGE = '#89a375';
  const MIST = '#a2c0c5';
  const INK = '#33424d';
  const MUTED = '#6b7a84';
  const LINE = '#e3e8e5';
  const SERIF = "'Newsreader',Georgia,'Times New Roman',serif";
  const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const LEVEL_TONE = { good: { bg: SAGE, fg: '#ffffff' }, steady: { bg: MIST, fg: NAVY }, light: { bg: '#e9ecea', fg: NAVY } }[day.level];
  const firstName = greetingName ? greetingName.split(/\s+/)[0] : '';
  const hour = input.hour ?? 7;
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const weekday = dateLabel.split(' ')[0];
  const signOff = V.pick(V.SIGN_OFF, dayNo, 4)(weekday, firstName ? `, ${firstName}` : '');

  const eyebrow = (s: string, color = SAGE) =>
    `<p class="t-eyebrow" style="margin:0 0 10px;color:${color};font-family:${SANS};font-size:12px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;">${esc(s)}</p>`;
  const h2 = (s: string) => `<h2 class="t-h2" style="margin:0 0 16px;color:${NAVY};font-family:${SERIF};font-size:24px;line-height:1.3;font-weight:400;">${esc(s)}</h2>`;
  const rule = `<tr><td class="px" style="padding:4px 44px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${LINE};font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>`;
  const section = (inner: string, pad = '32px 44px') => `<tr><td class="px" style="padding:${pad};">${inner}</td></tr>`;
  const items = (list: C.Labeled[], dot: string) =>
    list
      .map(
        (i) => `<tr><td valign="top" style="padding:0 10px 14px 0;width:8px;"><div style="width:7px;height:7px;margin-top:8px;border-radius:7px;background:${dot};"></div></td><td style="padding:0 0 14px;font-family:${SANS};font-size:16px;line-height:1.55;color:${INK};" class="t-list"><strong style="display:block;color:${NAVY};font-weight:600;">${esc(i.label)}</strong>${esc(i.text)}</td></tr>`
      )
      .join('');
  const button = (href: string, text: string, bg: string, fg: string) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;border-radius:999px;background:${bg};color:${fg};text-decoration:none;font-family:${SANS};font-size:14px;font-weight:600;">${esc(text)}</a>`;

  const techNote = (s: string) =>
    `<p class="t-small" style="margin:0 0 16px;padding:10px 14px;border-left:3px solid ${MIST};background:#f4f7f8;color:${MUTED};font-family:${SANS};font-size:13px;line-height:1.55;">${esc(s)}</p>`;
  const proRows: Array<[string, string]> = [
    ['Weekday (Vara)', `${panchang.vara.name} · ${panchang.vara.lord}`],
    ['Tithi', `${panchang.tithi.name} · ${panchang.tithi.paksha} (${Math.round(panchang.tithi.percentageElapsed)}%)`],
    ['Moon nakshatra', `${panchang.nakshatra.name} pada ${panchang.nakshatra.pada} · ${panchang.nakshatra.lord}`],
    ['Yoga · Karana', `${panchang.yoga.name} · ${panchang.karana.name}`],
    ['Tarabala', `${day.taraName} (${day.taraGood ? 'favourable' : 'unfavourable'})`],
    ['Chandrabala', `Moon in house ${day.chandraHouse} from your Moon (${day.chandraGood ? 'favourable' : 'unfavourable'})`],
    ['Sade Sati', gochara.saturnSadeSatiActive ? 'Active' : 'Not active'],
    ['Transit tone', gochara.generalTransitTone],
  ];

  const glance = [
    { k: 'Best window', v: t(mu.abhijitMuhurat.start), s: 'for decisions' },
    pro ? { k: 'Moon in', v: panchang.nakshatra.name, s: phase.label } : { k: 'Moon', v: phase.label, s: 'tonight' },
    { k: 'Daylight', v: `${t(solar.sunrise)}–${t(solar.sunset)}`, s: town },
  ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light"/>
<meta name="supported-color-schemes" content="light"/>
<title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet"/>
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
  a{color:${NAVY};}
  @media (max-width:620px){
    .px{padding-left:24px!important;padding-right:24px!important;}
    .col{display:block!important;width:100%!important;padding:0 0 14px!important;}
    .cover h1{font-size:28px!important;}
    .glance td.cell{padding:14px 10px!important;}
    .glance .v{font-size:18px!important;}
    .t-eyebrow{font-size:13px!important;}
    .t-h2{font-size:26px!important;}
    .t-para{font-size:19px!important;line-height:1.6!important;}
    .t-lede{font-size:20px!important;}
    .t-list{font-size:17px!important;line-height:1.5!important;}
    .t-pill{font-size:15px!important;}
    .t-small{font-size:14px!important;}
    .t-prog{font-size:19px!important;}
    .t-foot{font-size:14px!important;}
    .col-in{padding:20px 18px 8px!important;}
    .win-when{display:block!important;width:auto!important;padding:0 0 8px!important;}
    .win-text{display:block!important;padding:0 0 22px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#eef2ef;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(highlight ? `${highlight.kicker}: ${highlight.title}. ${guide.essence}` : `${outlook}. ${guide.essence}`)}&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ef;">
<tr><td align="center" style="padding:28px 12px 40px;">

<!-- Masthead -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td align="center" style="padding:0 0 22px;">
  <a href="${esc(site)}" style="text-decoration:none;"><img src="${esc(site)}/brand/email-mark.png" width="56" height="38" alt="" style="display:block;margin:0 auto 10px;border:0;outline:none;color:#eef2ef;font-size:1px;"/></a>
  <p style="margin:0;color:${NAVY};font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:0.28em;text-transform:uppercase;">Wellness First Global</p>
  <p style="margin:4px 0 0;color:${MUTED};font-family:${SERIF};font-size:14px;font-style:italic;">Your Today, from Life Rhythm</p>
</td></tr>
</table>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;">

<!-- Cover -->
<tr><td class="px cover" style="padding:40px 44px 36px;background:${NAVY};background-image:linear-gradient(160deg,#0a2334 0%,#123a52 70%,#2f5a5f 100%);">
  ${eyebrow(`${dateLabel} · ${town}`, MIST)}
  <h1 style="margin:0 0 8px;color:#ffffff;font-family:${SERIF};font-size:34px;line-height:1.18;font-weight:400;letter-spacing:-0.01em;">${esc(headline)}</h1>
  <p style="margin:0 0 20px;color:${MIST};font-family:${SERIF};font-size:18px;font-style:italic;">${esc(kindLine)}${pro ? ` · Moon in ${esc(panchang.nakshatra.name)}` : ''}</p>
  <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:${LEVEL_TONE.bg};color:${LEVEL_TONE.fg};font-family:${SANS};font-size:12px;font-weight:600;letter-spacing:0.04em;">${esc(outlook)}${pro ? ` · ${day.score}/100` : ''}</span>
</td></tr>

<!-- Greeting and lede -->
${section(`
  <p style="margin:0 0 14px;color:${NAVY};font-family:${SERIF};font-size:22px;line-height:1.35;">${esc(hello)}${firstName ? `, ${esc(firstName)}` : ''}.</p>
  <p class="t-lede" style="margin:0;color:${INK};font-family:${SERIF};font-size:19px;line-height:1.65;">${esc(brief)}</p>
`, '36px 44px 28px')}

<!-- At a glance -->
${section(`
  <table role="presentation" class="glance" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f5;border-radius:12px;">
  <tr>${glance
    .map(
      (g, i) => `<td class="cell" width="33%" valign="top" style="padding:16px 18px;${i ? `border-left:1px solid ${LINE};` : ''}">
      <p class="t-small" style="margin:0 0 4px;color:${MUTED};font-family:${SANS};font-size:12px;letter-spacing:0.12em;text-transform:uppercase;">${esc(g.k)}</p>
      <p class="v" style="margin:0;color:${NAVY};font-family:${SERIF};font-size:20px;line-height:1.25;">${esc(g.v)}</p>
      <p class="t-small" style="margin:2px 0 0;color:${MUTED};font-family:${SANS};font-size:13px;">${esc(g.s)}</p></td>`
    )
    .join('')}</tr>
  </table>
`, '0 44px 28px')}

<!-- Worth knowing today -->
${
  highlight
    ? section(`
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-left:3px solid ${highlight.news ? SAGE : MIST};">
  <tr><td style="padding:2px 0 2px 18px;">
    ${eyebrow(highlight.kicker, highlight.news ? SAGE : MUTED)}
    <p style="margin:0 0 8px;color:${NAVY};font-family:${SERIF};font-size:21px;line-height:1.3;" class="t-h2">${esc(highlight.title)}</p>
    <p class="t-list" style="margin:0;color:${INK};font-family:${SANS};font-size:16px;line-height:1.55;">${esc(highlight.text)}</p>
    ${pro && highlight.tech ? `<p class="t-small" style="margin:6px 0 0;color:${MUTED};font-family:${SANS};font-size:13px;">${esc(highlight.tech)}</p>` : ''}
  </td></tr></table>
`, '0 44px 32px')
    : ''
}

${rule}

<!-- Across your life -->
${section(`
  ${eyebrow('Today, across your life')}
  ${h2('What matters today')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  ${levels
    .map(
      (l) => `<tr>
      <td valign="top" class="win-when t-list" style="padding:0 16px 16px 0;width:118px;font-family:${SANS};font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${SAGE};line-height:1.9;">${esc(l.k.replace(/^For you: .*/, 'For you'))}</td>
      <td valign="top" class="win-text t-list" style="padding:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.55;color:${INK};">${l.k.startsWith('For you: ') ? `<strong style="display:block;color:${NAVY};font-weight:600;">${esc(l.k.slice(9))}</strong>` : ''}${esc(l.v)}</td>
    </tr>`
    )
    .join('')}
  </table>
  ${pro ? techNote(`${day.evidence} The Moon's nakshatra today is ${panchang.nakshatra.name}; Muhurta texts group the 27 nakshatras by nature, and each group suits different kinds of action.`) : ''}
`, '32px 44px 8px')}

<!-- Skip today -->
${section(`
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f6;border-top:3px solid ${MIST};border-radius:0 0 12px 12px;">
  <tr><td class="col-in" style="padding:20px 20px 8px;">${eyebrow('Skip today', NAVY)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items(skip, MIST)}</table></td></tr></table>
`, '8px 44px 32px')}

${rule}

<!-- Windows -->
${section(`
  ${eyebrow(`Key windows in ${town}`)}
  ${h2('When to do what')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  ${windows
    .map(
      (w) => `<tr>
      <td valign="top" class="win-when" style="padding:0 16px 18px 0;width:118px;white-space:nowrap;"><span style="display:inline-block;padding:6px 10px;border-radius:8px;background:${w.caution ? '#f3efe8' : '#eef4ea'};color:${NAVY};font-family:${SANS};font-size:14px;font-weight:600;" class="t-pill">${esc(w.when)}</span></td>
      <td valign="top" class="win-text t-list" style="padding:2px 0 18px;font-family:${SANS};font-size:16px;line-height:1.55;color:${INK};"><strong style="display:block;color:${NAVY};font-weight:600;">${esc(w.kicker)}</strong>${esc(w.text)}${pro ? `<span class="t-small" style="display:block;margin-top:4px;color:${MUTED};font-size:13px;">${esc(w.tech)}</span>` : ''}</td>
    </tr>`
    )
    .join('')}
  </table>
  <p class="t-small" style="margin:0;color:${MUTED};font-family:${SANS};font-size:13px;">From the real sunrise (${t(solar.sunrise)}) and sunset (${t(solar.sunset)}) in ${esc(town)}.</p>
`, '32px 44px 32px')}

${
  pro
    ? `<!-- Pro detail -->
${section(`
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;">
  <tr><td style="padding:18px 20px 8px;">
    ${eyebrow('Pro detail · Panchang', MUTED)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${proRows
      .map(
        ([k, v]) => `<tr><td valign="top" class="t-small" style="padding:7px 12px 7px 0;border-top:1px solid ${LINE};width:38%;color:${MUTED};font-family:${SANS};font-size:13px;">${esc(k)}</td><td valign="top" class="t-small" style="padding:7px 0;border-top:1px solid ${LINE};color:${NAVY};font-family:${SANS};font-size:13px;">${esc(v)}</td></tr>`
      )
      .join('')}
    </table>
  </td></tr></table>
`, '0 44px 32px')}`
    : ''
}

${
  programs.length
    ? `<!-- Programs -->
${section(`
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${NAVY};border-radius:14px;">
  <tr><td style="padding:28px 28px 26px;">
    ${eyebrow('Wellness Waves', MIST)}
    <p style="margin:0 0 18px;color:#ffffff;font-family:${SERIF};font-size:23px;line-height:1.3;">Your sound for today</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${programs
      .map(
        (x) => `<tr><td style="padding:10px 0;border-top:1px solid rgba(255,255,255,0.14);width:84px;color:${MIST};font-family:${SANS};font-size:12px;letter-spacing:0.14em;text-transform:uppercase;vertical-align:top;" class="t-small">${esc(x.slot)}</td><td style="padding:9px 0;border-top:1px solid rgba(255,255,255,0.14);color:#ffffff;font-family:${SERIF};font-size:18px;line-height:1.4;" class="t-prog">${esc(x.name)}</td></tr>`
      )
      .join('')}
    </table>
    <p style="margin:22px 0 0;">${button(links.programs, 'Play your programs', SAGE, '#ffffff')}</p>
  </td></tr></table>
`, '0 44px 32px')}`
    : ''
}

<!-- Sign-off -->
${section(`
  <p style="margin:0 0 22px;">${button(links.today, 'Open your full day', '#ffffff', NAVY).replace('background:#ffffff;', `background:#ffffff;border:1.5px solid ${NAVY};`)}</p>
  <p class="t-para" style="margin:0;color:${INK};font-family:${SERIF};font-size:18px;line-height:1.6;">${esc(signOff)}</p>
  <p style="margin:4px 0 0;color:${MUTED};font-family:${SERIF};font-size:16px;font-style:italic;">Wellness First Global</p>
`, '4px 44px 40px')}

</table>

<!-- Footer -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td align="center" class="px t-foot" style="padding:28px 32px 0;font-family:${SANS};font-size:13px;line-height:1.7;color:${MUTED};">
  <p style="margin:0 0 12px;">Made from your own birth details and today’s sky, not a generic horoscope. It describes timing and pace, nothing more.</p>
  <p style="margin:0 0 12px;">You get this because you turned on the daily email in your Wellness Space.<br/>
  <a href="${esc(links.settings)}" style="color:${NAVY};">Change the time or place</a> &nbsp;·&nbsp; <a href="${esc(input.unsubscribeUrl)}" style="color:${NAVY};">Unsubscribe</a></p>
  <p style="margin:0;"><a href="${esc(site)}" style="color:${MUTED};text-decoration:none;">Wellness First Global</a></p>
</td></tr>
</table>

</td></tr></table>
</body></html>`;

  const line = (i: C.Labeled) => `- ${i.label}. ${i.text}`;
  const text = [
    `${dateLabel} · ${town} · ${outlook}${pro ? ` · ${day.score}/100` : ''}`,
    headline,
    `${kindLine}${pro ? ` · Moon in ${panchang.nakshatra.name}` : ''}`,
    '',
    `${hello}${firstName ? `, ${firstName}` : ''}.`,
    '',
    brief,
    '',
    `Best window ${t(mu.abhijitMuhurat.start)} · ${phase.label} · Daylight ${t(solar.sunrise)}–${t(solar.sunset)}`,
    ...(highlight ? ['', `${highlight.kicker.toUpperCase()}: ${highlight.title}`, highlight.text + (pro && highlight.tech ? ` (${highlight.tech})` : '')] : []),
    '',
    'WHAT MATTERS TODAY',
    ...levels.map((l) => `- ${l.k.replace(/^For you: (.*)/, 'For you ($1)')}. ${l.v}`),
    ...(pro ? [`  (${day.evidence})`] : []),
    '',
    'SKIP TODAY',
    ...skip.map(line),
    '',
    `KEY WINDOWS IN ${town.toUpperCase()}`,
    ...windows.map((w) => `- ${w.when}  ${w.kicker}. ${w.text}${pro ? ` (${w.tech})` : ''}`),
    `From the real sunrise (${t(solar.sunrise)}) and sunset (${t(solar.sunset)}).`,
    ...(pro ? ['', 'PRO DETAIL · PANCHANG', ...proRows.map(([k, v]) => `- ${k}: ${v}`)] : []),
    ...(programs.length ? ['', 'YOUR WELLNESS WAVES FOR TODAY', ...programs.map((x) => `- ${x.slot}: ${x.name}`)] : []),
    '',
    `Your full day: ${links.today}`,
    ...(programs.length ? [`Play your programs: ${links.programs}`] : []),
    '',
    signOff,
    'Wellness First Global',
    '',
    'Made from your own birth details and today’s sky. It describes timing and pace, nothing more.',
    '',
    `Change the time or place: ${links.settings}`,
    `Unsubscribe: ${input.unsubscribeUrl}`,
  ].join('\n');

  return { subject, html, text, summary: { level: day.level, headline, programs: programs.map((x) => x.name) } };
}
