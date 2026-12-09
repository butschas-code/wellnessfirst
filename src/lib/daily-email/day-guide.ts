/**
 * Daily email: what today is actually about, across life, not only work.
 *
 * The Moon moves through one of 27 nakshatras roughly every day, so each one gets its own
 * guide: a headline, what the day is like, and what it means for work, people, body and
 * mind, plus the one thing to skip. That alone makes a 27-day cycle where no two days read
 * alike. On top come the member's own signals: Tarabala (how today treats them personally),
 * Chandrabala (mood), the life area the Moon lights up for them, and the Moon's phase.
 *
 * Simple view never names a nakshatra or tara: those names are for Pro.
 * Copy rules: timing and pacing, plain words, no health promises.
 */
import type { Labeled } from '../astro-content.ts';

export interface NakshatraGuide {
  /** Headline, a short imperative. Also the email's subject on ordinary days. */
  title: string;
  /** What the day is like, one sentence. */
  essence: string;
  work: string;
  people: string;
  body: string;
  mind: string;
  skip: Labeled;
}

export const NAKSHATRA_GUIDE: Record<string, NakshatraGuide> = {
  Ashwini: {
    title: 'Start fast, start small',
    essence: 'The day has a quick, fresh-start energy: things begin easily and move fast.',
    work: 'Kick off the task you have been delaying. Momentum comes from starting, not from planning.',
    people: 'Quick check-ins beat long meetings. Offer help where you can give it right away.',
    body: 'Good for getting moving: a brisk walk, a run, a first session of something new.',
    mind: 'Don’t overthink. A rough first version is worth more than a perfect plan today.',
    skip: { label: 'Long deliberation', text: 'If you can decide in five minutes, decide.' },
  },
  Bharani: {
    title: 'Carry what matters',
    essence: 'An intense, heavy day that asks you to carry things through and face what you would rather not.',
    work: 'Pick the hardest obligation on your list and see it through to the end.',
    people: 'Honest talk about limits and responsibilities goes deeper than usual. Keep it fair.',
    body: 'Energy is strong but runs hot: spend it on effort, then rest properly tonight.',
    mind: 'Notice what you are holding onto out of duty alone. Name it; you don’t have to act on it yet.',
    skip: { label: 'New beginnings', text: 'Today is for carrying through, not for launching or signing.' },
  },
  Krittika: {
    title: 'Cut away the excess',
    essence: 'A sharp, cleansing day: good for cutting through clutter and saying things plainly.',
    work: 'Edit and simplify: delete the slide, cut the paragraph, drop the low-value task.',
    people: 'Directness lands, but it can burn. Be clear about the issue and warm about the person.',
    body: 'Keep food and routine simple today. A plain, uncluttered day suits you.',
    mind: 'Ask what you would cut if you had to halve your commitments.',
    skip: { label: 'Sharp words in a hurry', text: 'Criticism said fast today cuts deeper than you mean it to.' },
  },
  Rohini: {
    title: 'Let things grow',
    essence: 'A fertile, pleasant day: what you plant today tends to take root.',
    work: 'Start something you want to grow steadily: a project, a client relationship, a savings habit.',
    people: 'Warm and generous. Good for hosting, small gifts and unhurried time together.',
    body: 'Enjoy good food and comfort, in good measure. The day leans towards indulgence.',
    mind: 'Picture where you want something to be in a year, then take the first small step.',
    skip: { label: 'Overdoing comfort', text: 'Comfort is good today; too much of it makes tomorrow slow.' },
  },
  Mrigashira: {
    title: 'Follow your curiosity',
    essence: 'A searching, curious day: good for exploring, asking and looking around before choosing.',
    work: 'Research options, compare, ask questions. Gather before you decide.',
    people: 'Light, curious conversation. Ask people what they are excited about lately.',
    body: 'A walk somewhere new, or just a different route, suits the restless energy.',
    mind: 'Restlessness is information. Ask yourself what you are actually looking for.',
    skip: { label: 'Settling too early', text: 'Don’t lock in the first option you find today.' },
  },
  Ardra: {
    title: 'Clear the air',
    essence: 'A stormy, clearing day: tension can surface so it can be released, like rain after heat.',
    work: 'Tackle the messy problem head-on. Fix what is broken rather than polishing what works.',
    people: 'If something has been brewing, it may come up. Listen first, then say what you need to.',
    body: 'Let built-up tension out physically: a hard workout or a long walk in any weather.',
    mind: 'Let feelings pass through instead of arguing with them. They clear faster that way.',
    skip: { label: 'Delicate first meetings', text: 'New partnerships and first dates go better on a calmer day.' },
  },
  Punarvasu: {
    title: 'Return and try again',
    essence: 'A day of returning: picking up what was dropped, coming home, trying again.',
    work: 'Revisit a stalled project or an old idea. A second attempt goes better today.',
    people: 'Reconnect with someone you have lost touch with. A short message is enough.',
    body: 'Go back to a routine that used to work for you: a regular walk, a regular bedtime.',
    mind: 'Let go of yesterday’s misstep and start again. The day supports second chances.',
    skip: { label: 'Closing doors', text: 'Today favours return. Don’t burn a bridge you may want to cross again.' },
  },
  Pushya: {
    title: 'Use a rare good day',
    essence: 'One of the most supportive days of the month: calm, nourishing and good for almost anything worthwhile.',
    work: 'Start the important thing. Learning, investing and long-term plans all go well.',
    people: 'Look after people: cook for someone, mentor, give practical help.',
    body: 'A nourishing day: proper meals, a steady pace and an early night.',
    mind: 'Good for study, prayer, meditation or anything that steadies you.',
    skip: { label: 'Wasting it', text: 'Days this supportive are rare. Spend it on something that counts.' },
  },
  Ashlesha: {
    title: 'Watch the undercurrents',
    essence: 'A day of hidden currents: what goes unsaid matters more than what is said.',
    work: 'Good for strategy, negotiation prep and reading between the lines. Keep your cards close.',
    people: 'Notice pressure and manipulation, including your own. Say plainly what you want.',
    body: 'Energy can feel knotted. Stretch, breathe slowly, don’t force your way through tension.',
    mind: 'Notice where you feel entangled or obliged, and ask why.',
    skip: { label: 'Trusting too fast', text: 'Check offers and promises twice today.' },
  },
  Magha: {
    title: 'Honour your roots',
    essence: 'A proud, traditional day: about standards, legacy and where you come from.',
    work: 'Step into your authority. Good for formal occasions and setting the standard.',
    people: 'Call a parent or an elder. Family history and traditions come to the fore.',
    body: 'Stand tall. Posture, presence and an unhurried pace suit today.',
    mind: 'Ask what you inherited that you want to keep, and what you don’t.',
    skip: { label: 'Pride over progress', text: 'Being right matters less today than getting it done.' },
  },
  'Purva Phalguni': {
    title: 'Make room for joy',
    essence: 'A relaxed, pleasure-loving day: good for rest, romance and creative play.',
    work: 'Light, creative work flows; the heavy grind doesn’t. Do the enjoyable part of your job.',
    people: 'Good for dates, fun with friends and affection.',
    body: 'Rest counts today. A slow morning or a free afternoon is time well spent.',
    mind: 'Notice what gives you real pleasure, and what is only distraction.',
    skip: { label: 'Heavy commitments', text: 'Today is for enjoyment, not for signing up to hard things.' },
  },
  'Uttara Phalguni': {
    title: 'Make it official',
    essence: 'A steady, generous day for agreements, partnerships and keeping your word.',
    work: 'Sign, agree, formalise. Partnerships and contracts made today tend to last.',
    people: 'Help a friend in a concrete way. Loyalty is noticed today.',
    body: 'A regular day: keep to your routine and your usual hours.',
    mind: 'Think about which commitments you are proud to keep.',
    skip: { label: 'Vague promises', text: 'Say exactly what you will do and by when.' },
  },
  Hasta: {
    title: 'Use your hands',
    essence: 'A skilful, practical day: good for craft, detail and getting things done by hand.',
    work: 'Detailed, hands-on work goes well: fix, build, write, arrange.',
    people: 'Practical help says more than words today.',
    body: 'Make something with your hands: cook, garden, repair.',
    mind: 'Absorbing detail work is calming today. Get lost in one task.',
    skip: { label: 'Big abstract plans', text: 'Today rewards doing over theorising.' },
  },
  Chitra: {
    title: 'Make it beautiful',
    essence: 'A bright, design-minded day: good for making things look and work beautifully.',
    work: 'Design, presentation and finishing touches. Polish what you show to others.',
    people: 'Compliment generously. First impressions count more than usual today.',
    body: 'Dress well and tidy your space. Your surroundings lift your energy today.',
    mind: 'Look at the shape of your week as an architect would. What is out of place?',
    skip: { label: 'Style over substance', text: 'Make it look good, but make sure it works first.' },
  },
  Swati: {
    title: 'Go your own way',
    essence: 'A breezy, independent day: good for flexibility, trade and doing things your way.',
    work: 'Work on your own terms. Good for selling, trading and flexible arrangements.',
    people: 'Give and take space. A little independence strengthens relationships today.',
    body: 'Fresh air and movement: open the windows, get outside, keep things light.',
    mind: 'Bend rather than break. Adjust the plan without losing the aim.',
    skip: { label: 'Being pinned down', text: 'Don’t agree to rigid plans you will want to escape.' },
  },
  Vishakha: {
    title: 'Aim for one goal',
    essence: 'A focused, determined day: one clear goal and the patience to reach it.',
    work: 'Choose one target and push towards it all day. Ambition is rewarded.',
    people: 'Rivalry can creep in. Compete with your own best, not with people close to you.',
    body: 'Endurance over speed: steady effort you can keep up.',
    mind: 'Check whether the goal you are chasing is still the one you want.',
    skip: { label: 'Scattered effort', text: 'Two goals today means neither gets done.' },
  },
  Anuradha: {
    title: 'Show up for others',
    essence: 'A loyal, friendly day: good for teamwork, groups and keeping faith with people.',
    work: 'Collaborate. Shared projects and team efforts run smoothly today.',
    people: 'Be there for a friend. Small acts of loyalty count double.',
    body: 'Move with others: a group walk, a class, a game.',
    mind: 'Commit fully to whatever you are doing. Devotion steadies the mind.',
    skip: { label: 'Going it alone', text: 'Today rewards cooperation over solo heroics.' },
  },
  Jyeshtha: {
    title: 'Take responsibility',
    essence: 'A day of seniority and responsibility: step up, protect what is yours, lead.',
    work: 'Take charge of something nobody owns. Leadership is noticed today.',
    people: 'Protect without controlling. Ask before you take over.',
    body: 'Energy can tip into tension. Keep a rhythm of effort and pause.',
    mind: 'Notice where you feel you must do everything yourself.',
    skip: { label: 'Power struggles', text: 'Don’t turn a disagreement into a test of who is in charge.' },
  },
  Mula: {
    title: 'Get to the root',
    essence: 'A root-level day: good for getting to the bottom of things and pulling out what doesn’t belong.',
    work: 'Find the cause of a problem that keeps coming back. End what has run its course.',
    people: 'Hard truths can come out. Be honest, and be kind about it.',
    body: 'Clear out a drawer, a cupboard or a habit. Physical decluttering feels good today.',
    mind: 'Ask “why” three times about something that bothers you.',
    skip: { label: 'Celebrations and new ties', text: 'Today digs up; the next few days are better for building.' },
  },
  'Purva Ashadha': {
    title: 'Stand for something',
    essence: 'A confident, persuasive day: good for convincing others and defending what you believe in.',
    work: 'Pitch, argue your case, make the persuasive call.',
    people: 'Inspire rather than push. Enthusiasm is contagious today.',
    body: 'Water does you good: a swim, a long shower, enough to drink.',
    mind: 'Write down what you are unwilling to give up. It clarifies a lot.',
    skip: { label: 'Stubbornness', text: 'Conviction is good; refusing to listen isn’t.' },
  },
  'Uttara Ashadha': {
    title: 'Build to last',
    essence: 'A principled day: what you commit to today tends to endure.',
    work: 'Make long-term decisions and commitments. Integrity pays today.',
    people: 'Keep your promises, and only make ones you mean.',
    body: 'A disciplined day: keep your routine and finish what you start.',
    mind: 'Ask what you want to be known for, and act on it today.',
    skip: { label: 'Shortcuts', text: 'The quick way out today costs more later.' },
  },
  Shravana: {
    title: 'Listen closely',
    essence: 'A listening, learning day: good for taking things in and hearing what is actually said.',
    work: 'Learn, research, take notes. Meetings where you mostly listen go well.',
    people: 'Ask, then listen. People open up when they feel heard.',
    body: 'Turn the noise down: a walk without headphones, a quiet evening.',
    mind: 'Hear out your own inner voice before deciding anything.',
    skip: { label: 'Talking over people', text: 'Today rewards the listener.' },
  },
  Dhanishta: {
    title: 'Find your rhythm',
    essence: 'A rhythmic, prosperous day: good for music, teamwork and getting into a groove.',
    work: 'Find a work rhythm and ride it. Good for money matters and group effort.',
    people: 'Music, a shared meal, a party: rhythm brings people together today.',
    body: 'Dance, run to music, move to a beat.',
    mind: 'Notice the rhythm of your day and where it falls out of step.',
    skip: { label: 'Fighting the pace', text: 'Working against the people around you drains you today.' },
  },
  Shatabhisha: {
    title: 'Step back and see',
    essence: 'A solitary, searching day: good for quiet research, seeing things from outside and repairs.',
    work: 'Work alone on analysis, systems or anything that needs deep focus.',
    people: 'Keep social plans light. You may need more space than usual.',
    body: 'A quiet, restoring day: rest, water, an early night.',
    mind: 'Look at a problem as an outsider would. The fresh angle helps.',
    skip: { label: 'Crowds and noise', text: 'Today you think better on your own.' },
  },
  'Purva Bhadrapada': {
    title: 'Burn bright, carefully',
    essence: 'An intense, fiery day: strong for passion and big efforts, but it can tip into extremes.',
    work: 'Put intense energy into one serious goal. Don’t spread yourself thin.',
    people: 'Feelings run hot. Passion is fine; ultimatums aren’t.',
    body: 'Big energy needs an outlet: hard effort, then a real cool-down.',
    mind: 'Notice all-or-nothing thinking and look for the middle path.',
    skip: { label: 'Extremes', text: 'Big gestures and drastic decisions can wait a day.' },
  },
  'Uttara Bhadrapada': {
    title: 'Go deep and calm',
    essence: 'A deep, calm day: good for patience, wisdom and work that needs a steady hand.',
    work: 'Slow, careful work and long-term planning. Depth beats speed today.',
    people: 'Good for serious, quiet conversations.',
    body: 'Slow down. A calm pace and a long night’s sleep suit today.',
    mind: 'Good for meditation and reflection, and for settling restless thoughts.',
    skip: { label: 'Rushing', text: 'Hurry spoils the best things about today.' },
  },
  Revati: {
    title: 'Finish gently',
    essence: 'A gentle, completing day at the end of the Moon’s round: good for finishing, journeys and kindness.',
    work: 'Wrap things up. Finish, deliver, close the loop.',
    people: 'Kindness comes easily. Help someone without being asked.',
    body: 'Easy, gentle movement and a bit of comfort.',
    mind: 'Look back at the past month. What are you ready to let go of?',
    skip: { label: 'Big new starts', text: 'Endings are favoured; the fresh start comes in a day or two.' },
  },
};

export const guideFor = (nakshatra: string): NakshatraGuide => NAKSHATRA_GUIDE[nakshatra] ?? NAKSHATRA_GUIDE.Hasta;

/**
 * How today treats the member personally (Tarabala), by tara name. `outlook` is the short
 * word on the cover; `stance` the sentence in the brief; `caution` an extra thing to skip
 * on the four difficult taras.
 */
export const TARA_STANCE: Record<string, { outlook: string; stance: string; caution?: Labeled }> = {
  Janma: {
    outlook: 'Sensitive for you',
    stance: 'For you personally it is a sensitive day: you take things more to heart, so keep it simple and look after yourself.',
    caution: { label: 'Taking it personally', text: 'You are more sensitive today. Let small slights go.' },
  },
  Sampat: { outlook: 'Good for you', stance: 'For you personally, the day favours gains: good effort pays back.' },
  Vipat: {
    outlook: 'Bumpy for you',
    stance: 'For you personally, expect small snags: allow extra time and don’t read too much into delays.',
    caution: { label: 'Tight schedules', text: 'Small obstacles are likely. Leave buffers between plans.' },
  },
  Kshema: { outlook: 'Easy for you', stance: 'For you personally, a day of ease: things tend to go smoothly.' },
  Pratyak: {
    outlook: 'Uphill for you',
    stance: 'For you personally, things push back today, so pick your battles.',
    caution: { label: 'Forcing it', text: 'If something resists twice, leave it for tomorrow.' },
  },
  Sadhana: { outlook: 'Productive for you', stance: 'For you personally, effort gets results: practice and persistence pay off.' },
  Naidhana: {
    outlook: 'Go gently',
    stance: 'For you personally, a day to go gently: keep plans modest and avoid big risks.',
    caution: { label: 'Big risks', text: 'No major bets, purchases or ultimatums today.' },
  },
  Mitra: { outlook: 'Friendly for you', stance: 'For you personally, a friendly day: people and circumstances tend to help.' },
  'Parama Mitra': { outlook: 'Strong for you', stance: 'For you personally, a very supportive day: one worth putting to good use.' },
};

/** The Moon's phase from the tithi (1–30): the direction of the month's energy. */
export function moonPhase(tithi: number): { label: string; line: string } {
  if (tithi === 15) return { label: 'Full Moon', line: 'It is Full Moon: feelings run high, and it is a natural time to finish and celebrate.' };
  if (tithi === 30) return { label: 'New Moon', line: 'It is New Moon: a quiet turning point, better for intentions than for pushing.' };
  if (tithi < 15) {
    return tithi <= 7
      ? { label: 'Young Moon', line: 'The Moon is young and growing: a good phase to begin and add.' }
      : { label: 'Waxing Moon', line: 'The Moon is filling out: keep building on what you started this month.' };
  }
  return tithi <= 22
    ? { label: 'Waning Moon', line: 'The Moon is waning: a good phase to finish, sort and simplify.' }
    : { label: 'Late Moon', line: 'The Moon is nearly dark: wind down, clear out and rest before the next cycle.' };
}

/** Small, same-day actions for the life area the Moon lights up for this member. */
export const AREA_ACTION: Record<number, Labeled[]> = {
  1: [
    { label: 'Your own goals', text: 'Spend ten minutes on something that is only for you.' },
    { label: 'How you show up', text: 'Wear the thing that makes you feel ready.' },
    { label: 'Your energy', text: 'Notice when you feel sharpest today and protect that hour.' },
  ],
  2: [
    { label: 'Money check', text: 'Look at your account and last week’s spending for five minutes. Just look.' },
    { label: 'What you value', text: 'Spend on one thing that really matters to you, and skip one that doesn’t.' },
    { label: 'Savings', text: 'Move a small amount into savings today, even a token one.' },
  ],
  3: [
    { label: 'Write it down', text: 'A message, a post, a note: put your thoughts into words today.' },
    { label: 'Take the initiative', text: 'Make the first move on something that is waiting for someone to start.' },
    { label: 'A short trip', text: 'A quick visit or local errand fits nicely into today.' },
  ],
  4: [
    { label: 'Home', text: 'Fix one small thing at home that has been bothering you.' },
    { label: 'Family', text: 'Call or spend unhurried time with someone close to home.' },
    { label: 'Your space', text: 'Make it a little calmer: clear one surface, open a window.' },
  ],
  5: [
    { label: 'Play', text: 'Make room for something fun, with no goal attached.' },
    { label: 'A new idea', text: 'Write down the idea you keep coming back to and sketch the first step.' },
    { label: 'Create', text: 'Thirty minutes on a creative project moves it more than you expect.' },
  ],
  6: [
    { label: 'Daily systems', text: 'Improve one routine: your to-do list, your inbox, your morning.' },
    { label: 'A nagging problem', text: 'Pick one practical problem and find a fix today.' },
    { label: 'Good habits', text: 'Regular meals, a walk and a set finish time keep today on track.' },
  ],
  7: [
    { label: 'Your partner', text: 'Check in with your partner or closest collaborator: what do they need this week?' },
    { label: 'Agreements', text: 'Put one expectation in writing so nobody has to guess.' },
    { label: 'One-to-one', text: 'A conversation with one person beats a group meeting today.' },
  ],
  8: [
    { label: 'Shared money', text: 'Look at a joint account, a bill or a subscription you share.' },
    { label: 'Go deeper', text: 'Spend focused time on a subject you want to understand properly.' },
    { label: 'A change', text: 'Take one step on a change you have been circling.' },
  ],
  9: [
    { label: 'Learn', text: 'Read a chapter, watch a lecture or ask someone who knows.' },
    { label: 'The bigger why', text: 'Remind yourself why your main project matters to you.' },
    { label: 'A journey', text: 'Look at a trip you want to take, near or far.' },
  ],
  10: [
    { label: 'Your work', text: 'Make visible progress on the project people judge you by.' },
    { label: 'Ownership', text: 'Own one decision that has been floating without an owner.' },
    { label: 'Your word', text: 'Follow up on a promise you made. It is noticed.' },
  ],
  11: [
    { label: 'Your network', text: 'Send one message to someone in your wider circle.' },
    { label: 'Your goals', text: 'Look at your goals and pick the one to move this week.' },
    { label: 'Community', text: 'Show up for a group you belong to, online or in person.' },
  ],
  12: [
    { label: 'Rest', text: 'Plan a quiet evening and an early night.' },
    { label: 'Let go', text: 'Drop one commitment or worry that no longer earns its place.' },
    { label: 'Time alone', text: 'Take half an hour on your own, without a screen.' },
  ],
};

/**
 * When the Moon is slow it stays in the same nakshatra two days running (once or twice a
 * month). The theme holds, but the second day is about building on the first, by the kind of
 * day (the nakshatra group), so the email never repeats yesterday's lines.
 */
export const SECOND_DAY: Record<string, { work: string; people: string; body: string; mind: string }> = {
  fixed: {
    work: 'Yesterday you laid foundations. Today, add the second layer: the follow-up, the paperwork, the next block.',
    people: 'Confirm what was agreed yesterday, in writing if it matters.',
    body: 'Repeat yesterday’s good routine. The second time is what makes it stick.',
    mind: 'Check that what you committed to still feels right after a night’s sleep.',
  },
  moving: {
    work: 'Keep things in motion: finish the errands and changes you began yesterday.',
    people: 'Follow up with whoever you met or called yesterday.',
    body: 'Keep moving: a different route or a new place again today.',
    mind: 'Notice what yesterday’s changes have already shifted, however small.',
  },
  quick: {
    work: 'Another day for quick wins. Clear the next batch of small tasks.',
    people: 'Answer the messages that came back from yesterday’s round.',
    body: 'Short bursts suit you again today: brisk, then a pause.',
    mind: 'Count what you finished yesterday. It is more than you think.',
  },
  soft: {
    work: 'Keep the gentle, creative work going. A second session deepens it.',
    people: 'Stay in touch with whoever you reached out to yesterday.',
    body: 'Comfort and ease again today: soft clothes, good food, a slower pace.',
    mind: 'Let yesterday’s good moments settle. No need to make more of them.',
  },
  mixed: {
    work: 'More upkeep: take the next item off the maintenance list.',
    people: 'Share the everyday load: ask for help with one chore.',
    body: 'Keep your routine plain and regular.',
    mind: 'Small finished tasks add up. Note two you closed this week.',
  },
  sharp: {
    work: 'Yesterday you found the problem. Today, act on what you found.',
    people: 'If a hard truth came out yesterday, give it room today rather than reopening it.',
    body: 'Finish the clear-out you started: one more drawer, one more habit.',
    mind: 'Write down what you learned yesterday before the clarity fades.',
  },
  fierce: {
    work: 'Push on with the hard task for a second day. You are past the worst of it.',
    people: 'If tempers ran high yesterday, smooth things over today.',
    body: 'Recover from yesterday’s effort: lighter work, more sleep.',
    mind: 'Notice how much you carried yesterday, and put one thing down.',
  },
};
