/**
 * Daily email: what today is actually about, written as a short reading rather than slogans.
 *
 * The Moon moves through one of 27 nakshatras roughly every day, so each one has its own
 * guide: a calm title, a theme paragraph (in plain words, what the day suits), a few
 * sentences each for work, people, body and mind (what to do, why, and what to go easy on),
 * and a question to carry through the day. A 27-day cycle where no two days read alike.
 * On top come the member's own signals, woven into one paragraph: Tarabala (how today treats
 * them), Chandrabala (mood), the life area the Moon lights up for them, the Moon's phase.
 *
 * Simple view never names a nakshatra or tara: those names are for Pro.
 * Copy rules: calm, plain, specific. Timing and pacing only, no health promises.
 */
import type { Labeled } from '../astro-content.ts';

export interface NakshatraGuide {
  /** Calm, descriptive title. Also the email's subject on ordinary days. */
  title: string;
  /** What the day is about and why, 3–4 sentences, in plain words. */
  theme: string;
  work: string;
  people: string;
  body: string;
  mind: string;
  /** One reflective question for the day. */
  question: string;
}

export const NAKSHATRA_GUIDE: Record<string, NakshatraGuide> = {
  Ashwini: {
    title: 'A day for quick beginnings',
    theme: 'Today suits starting things. Small first steps, quick decisions and anything you have been putting off go easier than usual. It is less good for long, heavy plans, so aim for momentum rather than completeness.',
    work: 'Use the morning to start what you have been circling: the first email, the first draft, the first call. You do not need the whole plan, only the first move. Long strategy sessions sit less well with today; keep them for a steadier day.',
    people: 'Short, direct contact works better than long meetings. If someone needs a hand, help now rather than promising to later; quick help counts for more today than generous intentions.',
    body: 'A good day to get moving after a pause: a brisk walk, a first run, the class you meant to try. Start lighter than you think you need to; the point is the beginning, not the record.',
    mind: 'Your thoughts may race ahead of you. Write down the three things you most want to start this month, then pick one and take a single step on it today. Overthinking is the main thing to avoid.',
    question: 'What would I start today if I didn’t need it to be perfect?',
  },
  Bharani: {
    title: 'A day for carrying things through',
    theme: 'Today is better for carrying things through than for beginning them. Work that needs stamina, a difficult conversation you have been avoiding or a commitment you need to honour all fit the day. It may feel heavier than usual; that is the day doing its job, not a sign that something is wrong.',
    work: 'Take the obligation you least want to face and see it through: the overdue report, the difficult decision, the duty that keeps sliding. It will cost effort, and it will feel lighter tomorrow. Leave launches, signatures and fresh starts for another day.',
    people: 'Conversations about limits, responsibilities and who carries what can go deeper than usual. Be honest about what you can hold and what you cannot. Keep it fair: intensity can tip into blame.',
    body: 'Energy runs strong but hot. Put it into real effort, then give yourself proper rest tonight; this is a day that asks for recovery afterwards.',
    mind: 'Notice what you are carrying only out of duty, without wanting to. You don’t have to drop it today, but naming it honestly is a start.',
    question: 'What am I carrying that is no longer mine to carry?',
  },
  Krittika: {
    title: 'A day for clearing and cutting back',
    theme: 'Today suits cutting back and being direct. Clear out what is excess, make the decision you have been circling, say the thing plainly. The same directness can come across as harsh, so be clear without being cutting.',
    work: 'Edit rather than add. Cut the slide that doesn’t earn its place, shorten the document, drop the task that only looks productive. Simplifying today makes the rest of the week easier.',
    people: 'Clarity is welcome, but words land harder than usual. Be clear about the issue and warm about the person. If criticism is needed, give it slowly, not in a hurry between other things.',
    body: 'A plain day suits you: simple meals, a tidy routine, less clutter around you. Avoid heavy, rich food late in the day.',
    mind: 'Imagine you had to halve your commitments. What would go first? You may not act on it yet, but the answer is useful.',
    question: 'What would I cut if I had to halve everything?',
  },
  Rohini: {
    title: 'A day for growth and comfort',
    theme: 'Today is one of the easiest days of the month for building and growing things. Plans, relationships and projects you want to last get a good start now. The one risk is comfort: it is easy to enjoy the day and get little done.',
    work: 'Plant something you want to grow: a client relationship, a savings habit, a project with a long horizon. What begins today tends to take root. It is less suited to quick, throwaway decisions.',
    people: 'A generous, easy day for hosting, small gifts and unhurried time together. People are receptive to warmth; offer it freely.',
    body: 'Good food and comfort are part of the day, in good measure. Enjoy a proper meal with others rather than grazing alone.',
    mind: 'Picture where you would like one part of your life to be a year from now, then take one small, concrete step towards it. Growth that starts on a day like this rarely needs forcing; it needs tending.',
    question: 'What do I want to still be growing a year from now?',
  },
  Mrigashira: {
    title: 'A day for searching and exploring',
    theme: 'Today suits looking around before choosing. Research, comparing options, asking questions and trying things out all go well. You may feel restless; use that to explore rather than to commit.',
    work: 'Research, compare, ask questions. It is a better day for gathering information than for committing to an answer. If a decision is due, give yourself one more round of looking before you lock it in.',
    people: 'Light, curious conversation goes well. Ask people what they are excited about lately, and listen for what surprises you.',
    body: 'The restless energy wants movement: walk a route you don’t know, explore a new place, get outside for a while. Sitting still all day tends to turn curiosity into fidgeting.',
    mind: 'Restlessness is information. Instead of fighting it, ask what you are actually looking for. The answer may be smaller and clearer than you expect.',
    question: 'What am I really searching for right now?',
  },
  Ardra: {
    title: 'A day for clearing the air',
    theme: 'Today tends to bring tension to the surface. Problems that have been simmering may come out, in you or around you. That is uncomfortable, but it is also the moment they can be dealt with properly.',
    work: 'Tackle the messy problem rather than polishing what already works. Fix the broken process, address the conflict in the project, have the overdue talk with a colleague. New partnerships and first meetings go better on a calmer day.',
    people: 'If something has been brewing, it may come out today. Listen first; let the other person finish. Then say what you need, plainly and without heat.',
    body: 'Built-up tension wants an outlet. A hard workout or a long walk in any weather helps more than sitting still with it.',
    mind: 'Let feelings pass through rather than arguing with them. A storm clears faster when you don’t fight it.',
    question: 'What has been brewing that needs to be said?',
  },
  Punarvasu: {
    title: 'A day for returning and renewing',
    theme: 'Today suits returning to things. Pick up what you dropped, try again at something that did not work the first time, get back in touch with someone. It is a forgiving day for second attempts.',
    work: 'Revisit a stalled project or an idea you shelved. A second attempt goes better than a first one would. It is not a day to burn bridges or close doors for good.',
    people: 'Reconnect with someone you have lost touch with. A short, warm message is enough; you don’t have to explain the silence.',
    body: 'Go back to a routine that used to work for you: a regular walk, a regular bedtime, a way of eating that suited you. Returning is easier than starting from scratch, and today makes it easier still.',
    mind: 'Let go of yesterday’s misstep and begin again. Today supports second chances, including the ones you give yourself.',
    question: 'What deserves a second chance from me?',
  },
  Pushya: {
    title: 'A day for nourishing what matters',
    theme: 'Today is one of the most supportive days of the month. Almost anything worthwhile goes well, especially learning, looking after people and long-term plans. If you have something important to start or settle, this is a good day to use for it.',
    work: 'Start the important thing you have been waiting for the right moment to begin. Investments of time or money made today tend to be sound. The only real mistake is spending the day on trivia.',
    people: 'Look after people in practical ways: cook for someone, mentor a younger colleague, give the help that is actually needed rather than the help that is easy to give. Care offered today tends to be remembered long after.',
    body: 'A nourishing day: proper meals at regular times, a steady pace, an early night. Your energy responds well to care today.',
    mind: 'Good for study, prayer, meditation or anything that steadies you. Twenty quiet minutes today go further than usual.',
    question: 'What would I do with a truly good day?',
  },
  Ashlesha: {
    title: 'A day of undercurrents',
    theme: 'Today a lot happens below the surface. Motives, politics and unspoken agendas matter more than usual, including your own. Pay attention to what is not being said, and keep your own dealings straightforward.',
    work: 'Good for strategy, negotiation preparation and reading between the lines. Keep your cards close and check the small print. Agreements made in a hurry today may not be what they seem.',
    people: 'Notice pressure and quiet manipulation, including your own. Saying plainly what you want is the best protection against the day’s undercurrents.',
    body: 'Energy can feel knotted. Slow stretching and long, calm breaths help more than forcing your way through tension.',
    mind: 'Notice where you feel entangled or obliged, and ask why. Understanding the knot is the first step to loosening it.',
    question: 'Where do I feel entangled, and why?',
  },
  Magha: {
    title: 'A day for roots and standards',
    theme: 'Today suits standards and the formal side of life. Doing things properly, honouring commitments to family and representing yourself well all fit the day. It favours the official meeting over the casual chat.',
    work: 'Step into your authority: chair the meeting, set the standard, make the formal decision. It is a good day for ceremonies and official moments. Let being right matter less than getting it done.',
    people: 'Call a parent or an elder, or simply think of where you come from. Family history and tradition carry more weight today than usual.',
    body: 'Presence matters today: stand tall, move at an unhurried pace, dress with some care. How you carry yourself shapes how the day treats you, more than usual.',
    mind: 'Ask what you have inherited, in habits and beliefs, that you want to keep, and what you would rather put down. Respecting where you come from does not mean repeating all of it.',
    question: 'What have I inherited that I want to keep?',
  },
  'Purva Phalguni': {
    title: 'A day for rest and enjoyment',
    theme: 'Today is better for enjoyment than for hard work. Rest, time with people you like and creative play all go well. Demanding or high-stakes tasks are better moved to another day if you can.',
    work: 'Do the enjoyable, creative part of your work; the heavy lifting sits less well. Avoid signing up to hard new commitments today.',
    people: 'Good for dates, fun with friends and affection. Make time for someone you simply enjoy being with.',
    body: 'Rest counts as productive today. A slow morning or a free afternoon is time well spent, not time lost.',
    mind: 'Notice the difference between what gives you real pleasure and what is only distraction. They feel similar in the moment and very different afterwards.',
    question: 'What gives me real pleasure, rather than distraction?',
  },
  'Uttara Phalguni': {
    title: 'A day for agreements and loyalty',
    theme: 'Today suits agreements and commitments. Contracts, partnerships, promises and anything meant to last get a solid footing. Being generous and keeping your word count for more than usual.',
    work: 'Sign, agree, formalise. Contracts and partnerships made today tend to hold. Be precise: say exactly what you will do and by when.',
    people: 'Help a friend in a concrete way. Loyalty and reliability are noticed today, and remembered.',
    body: 'A regular day suits you: keep to your usual routine and your usual hours. Reliability towards yourself is part of what this day is about.',
    mind: 'Think about the commitments you are proud to keep, and the ones you keep only from habit. The first kind deserve more of your energy; the second deserve an honest look.',
    question: 'Which of my commitments am I proud of?',
  },
  Hasta: {
    title: 'A day for skilled, practical work',
    theme: 'Today suits practical, hands-on work. Craft, detail, fixing things and getting tasks done go well. It rewards doing over discussing.',
    work: 'Detailed, hands-on work goes well: fixing, building, writing, arranging. Big abstract plans can wait; today is for making things real.',
    people: 'Practical help says more than words. Offer a hand with something specific.',
    body: 'Make something with your hands: cook, garden, repair, draw. It settles the day.',
    mind: 'Absorbing detail work is calming today. Let yourself get lost in one task for an hour.',
    question: 'What can I make real with my own hands today?',
  },
  Chitra: {
    title: 'A day for craft and beauty',
    theme: 'Today suits design and presentation. Making things look good and work well, from a document to a room, gets more out of the day than raw output. Care with the finish pays off.',
    work: 'Design, presentation and finishing touches. Polish what others will see. Just make sure it works before you make it look good.',
    people: 'Compliment generously and specifically. First impressions count for more today than usual.',
    body: 'Your surroundings lift your energy today: tidy your space, dress with some care, bring in light and order. Ten minutes spent on your environment repays itself in focus.',
    mind: 'Look at the shape of your week as an architect would. What is out of place, and what would make it work better?',
    question: 'What would make my days better designed?',
  },
  Swati: {
    title: 'A day for flexibility and independence',
    theme: 'Today suits independence and flexibility. Trading, negotiating, travelling and doing things your own way go well. Plans may shift; the day rewards adapting rather than holding on.',
    work: 'Work on your own terms where you can. Good for selling, trading and flexible arrangements. Avoid agreeing to rigid plans you will want to escape later.',
    people: 'Give and take space. A little independence strengthens close relationships today rather than weakening them.',
    body: 'Fresh air and movement suit you: open the windows, get outside, keep things light. Heavy meals and long hours in one chair work against the day.',
    mind: 'Adjust the plan without losing the aim. Ask where you are holding on too tightly.',
    question: 'Where could I bend instead of break?',
  },
  Vishakha: {
    title: 'A day for one clear goal',
    theme: 'Today suits concentrated effort toward one goal. You can push something important a long way if you pick one aim and stay on it. The day can make you impatient, so expect friction if you try to rush others.',
    work: 'Choose one target and work towards it all day. Ambition is rewarded today; scattered effort is not. Avoid starting anything important that you cannot finish.',
    people: 'Rivalry can creep in, even with people close to you. Compete with your own best, not with them.',
    body: 'Endurance over speed: steady effort that you can keep up for the whole day. Pace yourself like a long walk, not a sprint, and stop before you are spent.',
    mind: 'Check whether the goal you are chasing is still the one you want. Determination is only useful when it points in the right direction.',
    question: 'Is the goal I am chasing still the one I want?',
  },
  Anuradha: {
    title: 'A day for friendship and teamwork',
    theme: 'Today suits teamwork and loyalty. Groups, collaborations and keeping faith with people go well. Working with others gets more done than working alone.',
    work: 'Collaborate. Shared projects and team efforts run smoothly; going it alone is harder than it needs to be today.',
    people: 'Be there for a friend. Small acts of loyalty, a call, a favour, showing up, count double today.',
    body: 'Move with others if you can: a group walk, a class, a game. Shared effort feels lighter today, and the company is half the point.',
    mind: 'Commit fully to whatever you are doing. Devotion, even to a small task, steadies the mind.',
    question: 'Who could I show up for today?',
  },
  Jyeshtha: {
    title: 'A day for taking responsibility',
    theme: 'Today is about responsibility and taking charge. Stepping up, protecting what you are responsible for and making the senior call all fit the day. The risk is holding on too tightly, to control or to being right.',
    work: 'Take charge of something nobody owns. Leadership is noticed today. Avoid turning disagreements into tests of who is in charge.',
    people: 'Protect without controlling. Ask before you take over, even when you are sure you know best.',
    body: 'Energy can tip into tension. Keep a rhythm of effort and pause through the day.',
    mind: 'Notice where you feel you must do everything yourself. What would it take to trust someone else with part of it?',
    question: 'Where am I holding on too tightly to control?',
  },
  Mula: {
    title: 'A day for getting to the root',
    theme: 'Today suits getting to the bottom of things. Look for the real cause of a problem, and clear out what no longer belongs. It is a day for digging rather than building; new projects go better in the next few days.',
    work: 'Look for the cause of a problem that keeps coming back, not another patch for it. It is also a good day to end what has run its course: a project, a tool, an arrangement. Celebrations and new partnerships fit better on another day.',
    people: 'Hard truths can surface, in you or in others. Be honest, and be kind about it. Listening to the whole story first makes the difference.',
    body: 'Clear out a drawer, a cupboard or a habit. Physical decluttering feels good today and makes room.',
    mind: 'Take something that bothers you and ask “why” three times. The third answer is usually the real one.',
    question: 'What is the real root of what keeps bothering me?',
  },
  'Purva Ashadha': {
    title: 'A day for conviction',
    theme: 'Today suits persuading and standing your ground. Presenting a case, defending a position or making a pitch go well. Conviction helps; refusing to hear the other side does not.',
    work: 'Pitch, argue your case, make the persuasive call. People are open to a strong argument today. Hold back on big purchases and signatures.',
    people: 'Inspire rather than push. Enthusiasm is contagious today, and so is impatience.',
    body: 'Water does you good: a swim, a long shower, enough to drink through the day. If the day runs hot with opinions, water is the simplest way to cool down.',
    mind: 'Write down what you are unwilling to give up. It clarifies a lot, including what you can let go of.',
    question: 'What am I unwilling to give up?',
  },
  'Uttara Ashadha': {
    title: 'A day for lasting commitments',
    theme: 'Today suits commitments that are meant to last. What you take on now tends to stick, so choose deliberately. Doing things properly pays off; shortcuts tend to cost later.',
    work: 'Make long-term decisions and commitments. It is a strong day to settle something important for good. The quick way out costs more later.',
    people: 'Keep your promises, and only make the ones you mean. People will remember what you commit to today, so let it be something you can stand behind.',
    body: 'A disciplined day: keep your routine and finish what you start, including the walk or the early night. Small kept promises to yourself build the same trust as the big ones.',
    mind: 'Ask what you want to be known for, and act on it in one small way today. Character is mostly built on ordinary days like this one.',
    question: 'What do I want to be known for?',
  },
  Shravana: {
    title: 'A day for listening and learning',
    theme: 'Today suits listening and learning. Courses, reading, asking good questions and simply hearing people out all go well. You will get more from taking in than from talking.',
    work: 'Learn, research, take notes. Meetings where you mostly listen go well today. It is less suited to locking in permanent commitments.',
    people: 'Ask, then listen. People open up when they feel heard, and you will learn something you didn’t expect.',
    body: 'Turn the noise down: a walk without headphones, a quiet evening, less input. Your attention is a little more open than usual, so be choosy about what you feed it.',
    mind: 'Hear out your own inner voice before you decide anything. It is quieter than the outside world today, but clearer.',
    question: 'What am I not hearing, from others or from myself?',
  },
  Dhanishta: {
    title: 'A day for rhythm and shared effort',
    theme: 'Today suits rhythm and teamwork. Getting into a routine, working in step with others and anything involving music or movement go well. Once you find a pace, the day runs smoothly.',
    work: 'Find a work rhythm and ride it. Good for money matters and group effort. Working against the pace of the people around you drains you today.',
    people: 'Music, a shared meal, a gathering: rhythm brings people together today. If there is a group you have been meaning to join or bring together, this is a good day for it.',
    body: 'Move to a beat: dance, run to music, walk in step with someone. Rhythm makes effort feel lighter today.',
    mind: 'Notice the rhythm of your day and where it falls out of step. Small changes to timing can fix a lot.',
    question: 'Where is my life out of rhythm?',
  },
  Shatabhisha: {
    title: 'A day for solitude and perspective',
    theme: 'Today suits working on your own. Research, repairs, analysis and stepping back to see a situation from outside all go well. You may want more space and quiet than usual; take it.',
    work: 'Work alone on analysis, systems or anything that needs deep focus. Crowded meetings cost more than they give today.',
    people: 'Keep social plans light. Tell the people close to you that you need some space; it is easier to give when it is asked for.',
    body: 'A quiet, restoring day: rest, water, an early night. Crowded, noisy places drain you faster than usual, so give yourself some stillness.',
    mind: 'Look at a problem as an outsider would. The fresh angle often shows a simpler way through.',
    question: 'What would I see if I stepped outside my own situation?',
  },
  'Purva Bhadrapada': {
    title: 'A day of intensity',
    theme: 'Today brings intensity. It is strong for big efforts and things you care about deeply, but it pushes toward extremes. Put the energy into one worthwhile effort rather than spreading it into conflict.',
    work: 'Put intense energy into one serious goal rather than spreading it thin. Drastic decisions and big gestures can wait a day.',
    people: 'Feelings run hot. Passion is fine; ultimatums are not.',
    body: 'Big energy needs an outlet: hard effort, then a real cool-down. Without one, the heat tends to come out in words instead.',
    mind: 'Notice all-or-nothing thinking and look for the middle path. Most things are not as total as they feel today.',
    question: 'Where am I thinking in all-or-nothing terms?',
  },
  'Uttara Bhadrapada': {
    title: 'A day for depth and calm',
    theme: 'Today suits patience and a steady hand. Work that needs care, long-range thinking and calm judgement go well. Hurrying is the main way to spoil it.',
    work: 'Slow, careful work and long-term planning. Depth beats speed today.',
    people: 'Good for serious, quiet conversations, the kind that need time and no audience. Slow down your replies; people say more when they don’t feel rushed.',
    body: 'Slow down. A calm pace through the day and a long night’s sleep suit you.',
    mind: 'Good for meditation and reflection, and for settling thoughts that have been running in circles. Writing them down once, slowly, often ends the loop.',
    question: 'What needs more patience from me?',
  },
  Revati: {
    title: 'A day for completion and kindness',
    theme: 'Today suits finishing and tying up loose ends. Completing projects, travel and kindness to others all go well. Fresh starts come better in a day or two.',
    work: 'Wrap things up: finish, deliver, close the loop. Avoid big new starts until the Moon begins its next round.',
    people: 'Kindness comes easily. Help someone without being asked.',
    body: 'Easy, gentle movement and a bit of comfort. The end of a cycle is a time to ease off, not to push for more.',
    mind: 'Look back over the past month. What are you ready to let go of before the next one begins?',
    question: 'What am I ready to let go of?',
  },
};

export const guideFor = (nakshatra: string): NakshatraGuide => NAKSHATRA_GUIDE[nakshatra] ?? NAKSHATRA_GUIDE.Hasta;

/** How today treats the member personally (Tarabala): a phrase for the personal paragraph. */
export const TARA_PHRASE: Record<string, string> = {
  Janma: 'your own star returns today, which tends to make things feel more personal than they are',
  Sampat: 'the day favours gains, so effort tends to pay back',
  Vipat: 'small snags and delays are more likely than usual',
  Kshema: 'the day brings ease; things tend to go smoothly',
  Pratyak: 'things tend to push back today, so not every battle is worth fighting',
  Sadhana: 'effort gets results today; persistence pays off',
  Naidhana: 'the day asks you to go gently and keep risks small',
  Mitra: 'the day is friendly: people and circumstances tend to help',
  'Parama Mitra': 'this is one of your most supportive days',
};

/**
 * One paragraph on how the day meets this member: tara and mood together, so they never
 * contradict each other, then the life area the Moon lights up for them.
 */
export function personalReading(taraName: string, taraGood: boolean, moodGood: boolean, area: { name: string; about: string }, areaAction: string): string {
  const t = TARA_PHRASE[taraName] ?? TARA_PHRASE.Mitra;
  const T = t.charAt(0).toUpperCase() + t.slice(1);
  const first =
    taraGood && moodGood ? `For you personally, ${t}, and your mood is steady. It is a day worth putting to good use.`
    : taraGood ? `For you personally, ${t}, though your feelings sit closer to the surface than usual. Put the strength into tasks, and be gentler with people, including yourself.`
    : moodGood ? `For you personally, ${t}. Your mood is steady, though, which helps: keep plans a size smaller than you would like and let your calm carry the day.`
    : `For you personally it is a more demanding day. ${T}, and moods are more sensitive than usual. Modest plans, an early night and not taking things personally will serve you well.`;
  return `${first} The Moon also lights up your ${area.name.toLowerCase()} (${area.about.charAt(0).toLowerCase()}${area.about.slice(1)}). ${areaAction}`;
}

/** The Moon's phase from the tithi (1–30): label for the strip, line for the days it turns. */
export function moonPhase(tithi: number): { label: string; line: string } {
  if (tithi === 15) return { label: 'Full Moon', line: 'It is Full Moon: feelings run high, and it is a natural time to finish and celebrate.' };
  if (tithi === 30) return { label: 'New Moon', line: 'It is New Moon: a quiet turning point, better for intentions than for pushing.' };
  if (tithi < 15) return { label: `Waxing, day ${tithi}`, line: tithi <= 7 ? 'The Moon is young and growing: a good phase to begin and add.' : 'The Moon is past its first quarter and filling out: keep building on what you started this month.' };
  return { label: `Waning, day ${tithi - 15}`, line: tithi <= 22 ? 'The Moon has begun to wane: a good phase to finish, sort and simplify.' : 'The Moon is in its last quarter: wind down, clear out and rest before the next cycle.' };
}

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
export const SECOND_DAY: Record<string, { theme: string; work: string; people: string; body: string; mind: string }> = {
  fixed: {
    theme: 'Today continues yesterday’s steady, settling mood. Yesterday was for laying foundations; today is for adding the next layer and making it hold.',
    work: 'Do the follow-up that turns yesterday’s start into something real: the paperwork, the next block of work, the confirmation. Quick, throwaway decisions still sit poorly with the day.',
    people: 'Confirm what was agreed yesterday, in writing if it matters. Reliability is the theme.',
    body: 'Repeat yesterday’s good routine. The second time is what makes a habit stick.',
    mind: 'Check that what you committed to still feels right after a night’s sleep. If it does, stop revisiting it.',
  },
  moving: {
    theme: 'Today continues yesterday’s moving, changeable mood. Things are still in motion; keep them that way rather than nailing them down too early.',
    work: 'Finish the errands and changes you began yesterday. It is still a better day for adjusting than for permanent commitments.',
    people: 'Follow up with whoever you met or spoke to yesterday. A second contact turns a moment into a connection.',
    body: 'Keep moving: another walk, another route, some time somewhere new.',
    mind: 'Notice what yesterday’s changes have already shifted, however small.',
  },
  quick: {
    theme: 'Today continues yesterday’s quick, light mood. The momentum is still there; use it before it fades.',
    work: 'Clear the next batch of small tasks. Answers and decisions that are ready should be given today, not tomorrow.',
    people: 'Reply to whatever came back from yesterday’s round of messages.',
    body: 'Short bursts suit you again: something brisk, then a real pause.',
    mind: 'Count what you finished yesterday. It is usually more than it felt like.',
  },
  soft: {
    theme: 'Today continues yesterday’s soft, gentle mood. A second session of anything creative or kind deepens it.',
    work: 'Keep the creative or careful work going; the second day is where it gets good. Hard negotiations still fit better elsewhere.',
    people: 'Stay in touch with whoever you reached out to yesterday. Warmth repeated is warmth that lasts.',
    body: 'Comfort and ease again: soft clothes, good food, a slower pace.',
    mind: 'Let yesterday’s good moments settle. There is no need to make more of them.',
  },
  mixed: {
    theme: 'Today continues yesterday’s mixed, everyday mood. It remains a day for upkeep rather than launches.',
    work: 'Take the next item off the maintenance list. Prepare important things rather than launching them.',
    people: 'Share the everyday load: ask for help with one chore you usually carry alone.',
    body: 'Keep your routine plain and regular.',
    mind: 'Small finished tasks add up. Notice two you closed this week.',
  },
  sharp: {
    theme: 'Today continues yesterday’s sharp, clarifying mood. Yesterday was for finding things out; today is for acting on what you found.',
    work: 'Act on what you discovered yesterday: make the fix, end the arrangement, send the clear message. Delicate new beginnings still fit better on another day.',
    people: 'If a hard truth came out yesterday, give it room today rather than reopening it.',
    body: 'Finish the clear-out you started: one more drawer, one more habit.',
    mind: 'Write down what you learned yesterday before the clarity fades.',
  },
  fierce: {
    theme: 'Today continues yesterday’s fierce, demanding mood. You are past the worst of it; keep going, then recover.',
    work: 'Push on with the hard task for a second day. New beginnings, signatures and big purchases can still wait.',
    people: 'If tempers ran high yesterday, smooth things over today.',
    body: 'Recover from yesterday’s effort: lighter work, more sleep.',
    mind: 'Notice how much you carried yesterday, and put one thing down.',
  },
};
