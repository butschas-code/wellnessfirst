/**
 * Daily email variety: what keeps the email from reading the same every morning.
 *
 * The day's sky already changes (kind of day, the Moon's life area, the weekday), so the
 * lists are composed from those instead of fixed lists, and each fixed slot (mood, windows,
 * sign-off, subject) has several phrasings. Picks rotate by the calendar day, so two days
 * in a row never pick the same item from the same pool, and the email stays deterministic.
 *
 * Copy follows the site's rules: timing and pacing, plain words, no health promises.
 */
import type { Labeled } from '../astro-content.ts';

/** Days since 1970 for a YYYY-MM-DD date: the rotation counter. */
export function dayIndex(date: string): number {
  return Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000);
}

/**
 * Pick `k` items from `pool`, moving by `step` (default k) each day: consecutive days get
 * different items whenever step >= k and the pool holds at least k + step. A step coprime to
 * the pool size visits every start before repeating. `salt` shifts the start so slots don't move in step.
 */
export function rotate<T>(pool: readonly T[], day: number, k = 1, salt = 0, step = k): T[] {
  const n = pool.length;
  if (!n) return [];
  const start = (((day * step + salt) % n) + n) % n;
  return Array.from({ length: Math.min(k, n) }, (_, i) => pool[(start + i) % n]);
}
export const pick = <T>(pool: readonly T[], day: number, salt = 0): T => rotate(pool, day, 1, salt)[0];

/** Short key for a nakshatra group from its name ('a “quick” day' → 'quick'). */
export function kindKey(name: string): KindKey {
  const m = name.match(/“(\w+)”/);
  return ((m?.[1] ?? 'mixed') as KindKey);
}
export type KindKey = 'fixed' | 'moving' | 'quick' | 'soft' | 'mixed' | 'sharp' | 'fierce';

/* ───────────── Focus: one from the kind of day, one from the Moon's area, one for pace ───────────── */

export const FOCUS_BY_KIND: Record<KindKey, Labeled[]> = {
  fixed: [
    { label: 'Lay a foundation', text: 'Start the thing you want to still be doing in a year: a habit, a savings rule, a long project.' },
    { label: 'Make it official', text: 'Sign, register or put in writing what you have already decided.' },
    { label: 'Build, don’t tinker', text: 'Put your time into something that will hold, rather than quick fixes.' },
    { label: 'Set a routine', text: 'Pick a fixed time for one recurring task and put it in your calendar for the coming weeks.' },
  ],
  moving: [
    { label: 'Get out and about', text: 'Errands, visits and short trips fit today. Batch them into one round.' },
    { label: 'Change one thing', text: 'Swap a tool, move your desk, try a new route. Small changes stick easily today.' },
    { label: 'Learn by listening', text: 'A podcast, a talk or a long conversation teaches more than reading today.' },
    { label: 'Keep it flexible', text: 'Plan the day in loose blocks and leave room to move things around.' },
  ],
  quick: [
    { label: 'Clear the small stuff', text: 'Pick the tasks you can finish in under an hour and get them done.' },
    { label: 'Close a deal', text: 'Practical exchanges go well: sell, buy, trade, settle an invoice.' },
    { label: 'Book the appointment', text: 'Make the call or booking you have been putting off. It takes five minutes.' },
    { label: 'Practise a skill', text: 'Twenty focused minutes on something you are learning goes a long way today.' },
  ],
  soft: [
    { label: 'Reach out', text: 'Message a friend you have not spoken to in a while, just to say hello.' },
    { label: 'Make something', text: 'Give an hour to design, music, writing or anything you make with your hands.' },
    { label: 'Ask the favour', text: 'Gentle requests land well today. Ask kindly and be specific.' },
    { label: 'Mend a bridge', text: 'If something is unresolved with someone, today is a good day to soften it.' },
  ],
  mixed: [
    { label: 'Finish what’s open', text: 'Pick something already in progress and take it over the line.' },
    { label: 'Everyday upkeep', text: 'Cooking, cleaning, maintenance: the quiet work that makes the rest of the week easier.' },
    { label: 'Tidy the backlog', text: 'Go through your inbox or to-do list and close, delegate or delete.' },
    { label: 'Keep the rhythm', text: 'Do your usual routine well rather than starting anything new.' },
  ],
  sharp: [
    { label: 'Get to the root', text: 'Take one recurring problem and ask “why” until you reach the real cause.' },
    { label: 'Make the cut', text: 'Cancel, unsubscribe or end one thing that has run its course.' },
    { label: 'Say it straight', text: 'If a conversation needs honesty, today supports saying it clearly and kindly.' },
    { label: 'Research', text: 'Dig into the numbers, read the small print, check the facts.' },
  ],
  fierce: [
    { label: 'Tackle the hard task', text: 'Do first the task you have been avoiding. Today has the force for it.' },
    { label: 'Clear the backlog', text: 'Set a timer and work through the pile that has been growing.' },
    { label: 'Hold your ground', text: 'Good for competition, sport and standing up for what you need.' },
    { label: 'Push through', text: 'Effort pays off today. Pick one demanding goal and give it real energy.' },
  ],
};

/** Small, same-day actions for the life area the Moon lights up today. */
export const FOCUS_BY_AREA: Record<number, Labeled[]> = {
  1: [
    { label: 'Your own goals', text: 'Spend ten minutes on something that is only for you.' },
    { label: 'How you show up', text: 'Wear the thing that makes you feel ready. It changes the day more than you think.' },
    { label: 'Your energy', text: 'Notice when you feel sharpest today and protect that hour.' },
  ],
  2: [
    { label: 'Money check', text: 'Look at your account and last week’s spending for five minutes. No judgement, just a look.' },
    { label: 'What you value', text: 'Spend on one thing that really matters to you, and skip one that doesn’t.' },
    { label: 'Savings', text: 'Move a small amount into savings today, even a token one.' },
  ],
  3: [
    { label: 'Write it down', text: 'A message, a post, a note: good day to put your thoughts into words.' },
    { label: 'Take the initiative', text: 'Make the first move on something that is waiting for someone to start.' },
    { label: 'Short trips', text: 'A quick visit or local errand fits nicely into today.' },
  ],
  4: [
    { label: 'Home', text: 'Fix one small thing at home that has been bothering you.' },
    { label: 'Family time', text: 'Call or spend unhurried time with someone close to home.' },
    { label: 'Settle in', text: 'Make your space a little calmer: clear one surface, open a window.' },
  ],
  5: [
    { label: 'Play', text: 'Make room for something fun, without a goal attached.' },
    { label: 'A new idea', text: 'Write down the idea you keep coming back to and sketch the first step.' },
    { label: 'Create', text: 'Thirty minutes on a creative project moves it more than you expect.' },
  ],
  6: [
    { label: 'Daily systems', text: 'Improve one routine: your to-do list, your inbox, your morning.' },
    { label: 'Solve a problem', text: 'Pick a nagging practical problem and find a fix today.' },
    { label: 'Good habits', text: 'Regular meals, a walk and a set finish time keep today on track.' },
  ],
  7: [
    { label: 'Partnerships', text: 'Check in with your partner or closest collaborator: what do they need this week?' },
    { label: 'Agreements', text: 'Clarify one expectation in writing so nobody has to guess.' },
    { label: 'One-to-one', text: 'A conversation with one person beats a group meeting today.' },
  ],
  8: [
    { label: 'Shared money', text: 'Look at a joint account, a bill or a subscription you share.' },
    { label: 'Go deeper', text: 'Spend focused time on a subject you want to understand properly.' },
    { label: 'Make a change', text: 'Take one step on a change you have been circling.' },
  ],
  9: [
    { label: 'Learn something', text: 'Read a chapter, watch a lecture or ask someone who knows.' },
    { label: 'The bigger why', text: 'Remind yourself why your main project matters to you.' },
    { label: 'Plan a journey', text: 'Look at a trip you want to take, near or far.' },
  ],
  10: [
    { label: 'Your work', text: 'Make visible progress on the project people judge you by.' },
    { label: 'Take responsibility', text: 'Own one decision that has been floating without an owner.' },
    { label: 'Your reputation', text: 'Follow up on a promise you made. It is noticed.' },
  ],
  11: [
    { label: 'Your network', text: 'Send one message to someone in your wider circle.' },
    { label: 'Your goals', text: 'Look at your list of goals and pick the one to move this week.' },
    { label: 'Community', text: 'Show up for a group you belong to, online or in person.' },
  ],
  12: [
    { label: 'Rest', text: 'Plan a quiet evening and an early night.' },
    { label: 'Let go', text: 'Drop one commitment or worry that no longer earns its place.' },
    { label: 'Time alone', text: 'Take half an hour on your own, without a screen.' },
  ],
};

export const PACE: { supportive: Labeled[]; steady: Labeled[] } = {
  supportive: [
    { label: 'Important tasks first', text: 'Block your clearest hours for demanding work and key decisions.' },
    { label: 'Follow-through', text: 'Send pending messages and close open items before mid-afternoon.' },
    { label: 'Daylight walk', text: 'Fifteen minutes outside around midday keeps your focus fresh.' },
    { label: 'Say yes', text: 'If an opening comes up today, take it seriously.' },
    { label: 'Raise the bar', text: 'Pick one task and do it a notch better than usual.' },
    { label: 'Momentum', text: 'Start the day with a quick win, then go straight to the big task.' },
    { label: 'Decide', text: 'Make the decision you have been sitting on. Today supports it.' },
    { label: 'Ask', text: 'Ask for what you need: the meeting, the answer, the help.' },
  ],
  steady: [
    { label: 'One thing at a time', text: 'Choose the task that matters most and finish it before starting anything else.' },
    { label: 'Protect your diary', text: 'Keep non-essential meetings off today. Your own work comes first.' },
    { label: 'Gentle movement', text: 'A walk or a stretch between tasks keeps your energy even.' },
    { label: 'Lower the bar', text: 'Good enough is good enough today. Save perfect for another day.' },
    { label: 'Buffer time', text: 'Leave gaps between appointments so the day can breathe.' },
    { label: 'Early finish', text: 'Set a clear end time for work today and stick to it.' },
    { label: 'Prepare', text: 'Use today to prepare for a stronger day later this week.' },
    { label: 'Small steps', text: 'Break the big task into a first step you can do in twenty minutes.' },
  ],
};

/* ───────────── Keep off your plate ───────────── */

export const AVOID_BY_KIND: Record<KindKey, Labeled[]> = {
  fixed: [
    { label: 'Snap decisions', text: 'What you start today tends to stick, so don’t decide on a whim.' },
    { label: 'Optional travel', text: 'Trips you could postpone go better on another day.' },
  ],
  moving: [
    { label: 'Locking things in', text: 'Hold off on permanent commitments; today favours what can still change.' },
    { label: 'Sitting still all day', text: 'A day spent at one desk works against today’s pace.' },
  ],
  quick: [
    { label: 'Dragging it out', text: 'If a decision is ready, make it. Long deliberation drains today.' },
    { label: 'Big slow projects', text: 'Today is for quick wins, not for starting something that takes months.' },
  ],
  soft: [
    { label: 'Confrontation', text: 'Hard negotiations and arguments go badly today. Wait a day or two.' },
    { label: 'Harsh feedback', text: 'If you must give criticism, wrap it in care, or save it.' },
  ],
  mixed: [
    { label: 'Big launches', text: 'Don’t launch anything important today. Prepare it instead.' },
    { label: 'Starting from scratch', text: 'Building on what exists goes better than starting new.' },
  ],
  sharp: [
    { label: 'Delicate talks', text: 'Today cuts. Leave tender conversations and new partnerships for later.' },
    { label: 'Celebrations', text: 'Parties and big social plans fit other days better.' },
  ],
  fierce: [
    { label: 'Signing and buying big', text: 'Put off contracts and major purchases if you can.' },
    { label: 'New beginnings', text: 'Today is for pushing through, not for starting fresh.' },
  ],
};

export const AVOID_POOL: Labeled[] = [
  { label: 'Late, difficult talks', text: 'Sensitive conversations go worse late in the day, when you are tired.' },
  { label: 'Multitasking', text: 'Finish one meaningful task before moving to the next.' },
  { label: 'Eating on the run', text: 'Take a proper break away from screens to eat.' },
  { label: 'Overbooking', text: 'Say no to the meeting that could be an email.' },
  { label: 'Doom-scrolling', text: 'Keep the news and feeds to a set time, not all day.' },
  { label: 'Replying in a rush', text: 'Let a tricky message sit for an hour before you answer.' },
  { label: 'Skipping the break', text: 'Working straight through costs more than it saves.' },
  { label: 'Late screens', text: 'Put the phone away an hour before bed.' },
  { label: 'Other people’s urgency', text: 'Not everything marked urgent is your priority.' },
  { label: 'Comparing', text: 'Your pace is your own. Measure today against yesterday, not against others.' },
];

/* ───────────── Fixed slots, several phrasings ───────────── */

export const MOOD = {
  easy: [
    'Feelings and energy tend to flow easily today, a good day for people and for things that need a calm head.',
    'Your emotional weather is fair today. Conversations come more easily than usual.',
    'You are likely to feel more settled than on an average day. Use that calm for something that needs it.',
    'People tend to meet you halfway today. A good moment for the talk you have been planning.',
    'Inner tailwind today: it is easier to stay patient and good-humoured.',
  ],
  sensitive: [
    'Moods can be a little more sensitive today, so leave touchy conversations for another day if you can.',
    'You may feel things more strongly today. Give yourself a little extra room.',
    'Feelings run closer to the surface today. Pause before reacting to anything that stings.',
    'Emotional weather is changeable today. Keep plans simple and be kind to yourself.',
    'A day to read the room carefully. What you say may land harder than you mean it to.',
  ],
};

export const BIGGER: Record<'up' | 'down' | 'mixed', string[]> = {
  up: [
    'The bigger picture is on your side right now, a good time to push things forward.',
    'The slower background of the weeks is supportive at the moment: plans you push now tend to move.',
  ],
  down: [
    'The bigger picture is demanding right now, so pace yourself and keep buffers.',
    'The wider stretch you are in asks for patience. Steady beats fast at the moment.',
  ],
  mixed: [
    'The bigger picture is mixed, neither pushing nor holding you back.',
    'The background of the weeks is neutral right now: today’s own rhythm matters more.',
  ],
};

export const LEDE = [
  (tara: string, area: string, about: string) => `Today is ${tara} for you. Your natural focus is <em>${area}</em>: ${about}.`,
  (tara: string, area: string, about: string) => `For you, today is ${tara}. The Moon lights up <em>${area}</em>, so ${about} are where your attention goes most easily.`,
  (tara: string, area: string, about: string) => `Here is the short version: ${tara}, with your attention drawn to <em>${area}</em> (${about}).`,
];

export const WINDOW_TEXT = {
  decide: [
    'Around local noon: a strong window for important decisions and starting things.',
    'The middle of the day. Make the call, send the proposal, start the thing.',
    'Your best slot for anything that needs a clear yes or no.',
  ],
  avoid: [
    'Traditionally avoided for starting new things. Fine for routine work.',
    'A slot for routine and follow-up rather than fresh starts.',
    'Keep this stretch for ongoing work. Start new things before or after.',
  ],
};

export const SIGN_OFF = [
  (wd: string, n: string) => `Have a good ${wd}${n}.`,
  (wd: string, n: string) => `Enjoy your ${wd}${n}.`,
  (wd: string, n: string) => `Go well today${n}.`,
  (wd: string, n: string) => `Wishing you an easy ${wd}${n}.`,
  (wd: string, n: string) => `Make it a good one${n}.`,
];

/** A small thing to try. Practical, no promises. */
export const PRACTICE: Labeled[] = [
  { label: 'Three lines tonight', text: 'Before bed, write three lines: what went well, what didn’t, what you’ll do tomorrow.' },
  { label: 'The two-minute rule', text: 'If something takes less than two minutes, do it now instead of writing it down.' },
  { label: 'One window, one task', text: 'Use your best window below for one task only. Close everything else.' },
  { label: 'Slow first coffee', text: 'Drink your first coffee or tea without a screen. Five minutes, nothing else.' },
  { label: 'Walk and think', text: 'Take a problem for a ten-minute walk. Don’t solve it, just carry it.' },
  { label: 'Clear one surface', text: 'Your desk, a shelf, the kitchen table. A clear surface makes a clearer start.' },
  { label: 'Say thank you', text: 'Send one specific thank-you message today. Say what they did and why it mattered.' },
  { label: 'End-of-day shutdown', text: 'At the end of work, write tomorrow’s first task on a note, then stop.' },
  { label: 'Listen first', text: 'In your next conversation, ask one more question before giving your view.' },
  { label: 'Fresh air break', text: 'Open a window or step outside between two tasks, even for a minute.' },
  { label: 'Phone in another room', text: 'Leave your phone in another room for your most focused hour.' },
  { label: 'Plan the evening', text: 'Decide now what tonight is for, so it doesn’t just disappear.' },
];
