/**
 * Prashna topics: what a question is about, read from its own words by fixed rules (no AI, no network).
 *
 * Each topic carries:
 *  - `house`: the karya bhava (house of the matter) used by Tajika / Parashari prashna.
 *  - `kpYes`: the KP house group whose signification by the cusp sub lord promises the matter
 *    (KP Reader VI, "Horary Astrology"); `kpNo` the houses that deny it — by KP's rule the 12th from
 *    each promising house, unless the matter has its own classical denial set (health, separation).
 *  - `karaka`: the natural significator, used as a secondary testimony.
 *
 * The reader scores every topic by weighted keyword and phrase hits and picks the highest; the matched
 * words are returned so the page can show why, and the person can always change the topic.
 */
import type { PlanetName } from '../types.ts';

export type PrashnaTopicId =
  | 'job'
  | 'business'
  | 'money'
  | 'property'
  | 'moving'
  | 'travel-short'
  | 'travel-abroad'
  | 'marriage'
  | 'love'
  | 'reconcile'
  | 'separation'
  | 'children'
  | 'health'
  | 'study'
  | 'legal'
  | 'lost'
  | 'friends'
  | 'spiritual'
  | 'general';

export interface PrashnaTopic {
  id: PrashnaTopicId;
  /** Plain-English label for the page. */
  label: string;
  /** Karya bhava, 1..12. */
  house: number;
  kpYes: number[];
  kpNo: number[];
  karaka: PlanetName;
  /** Sensible, non-astrological next steps shown with the answer. */
  steps: [string, string, string];
}

/** KP denial = 12th from each promising house, minus the promising houses themselves. */
const deny = (yes: number[]) => [...new Set(yes.map((h) => ((h + 10) % 12) + 1))].filter((h) => !yes.includes(h)).sort((a, b) => a - b);

const T = (id: PrashnaTopicId, label: string, house: number, kpYes: number[], karaka: PlanetName, steps: [string, string, string], kpNo = deny(kpYes)): PrashnaTopic => ({
  id,
  label,
  house,
  kpYes,
  kpNo,
  karaka,
  steps,
});

export const PRASHNA_TOPICS: Record<PrashnaTopicId, PrashnaTopic> = {
  job: T('job', 'A job or role', 10, [2, 6, 10, 11], 'Saturn', ['Get the offer and its key terms in writing', 'Speak with the person who actually decides', 'Prepare your main points in advance']),
  business: T('business', 'A business, deal or client', 7, [7, 10, 11], 'Mercury', ['Agree scope, price and payment terms in writing', 'Check who signs and who pays', 'Start with a small first step you can review']),
  money: T('money', 'Money, gains or a loan', 11, [2, 6, 11], 'Jupiter', ['Only use money you can afford to set aside', 'Read the terms closely, or ask someone you trust', 'Don’t decide under time pressure']),
  property: T('property', 'Buying or renting a home', 4, [4, 11, 12], 'Mars', ['Visit at different times of day before committing', 'Get the full costs in writing', 'Have the contract checked before you sign']),
  moving: T('moving', 'Moving or relocating', 4, [3, 10, 12], 'Moon', ['List what you need nearby — work, schools, people', 'Spend a few days there before deciding', 'Give yourself time to settle in']),
  'travel-short': T('travel-short', 'A trip', 3, [3, 9, 11], 'Mercury', ['Leave extra time between connections', 'Travel during the day where you can', 'Keep the first day after arriving light']),
  'travel-abroad': T('travel-abroad', 'Going abroad', 9, [3, 9, 12], 'Rahu', ['Check visas, insurance and documents early', 'Talk to someone who has made the same move', 'Keep a fallback plan and savings buffer']),
  marriage: T('marriage', 'Marriage or commitment', 7, [2, 7, 11], 'Venus', ['Talk openly about what you each expect', 'Involve the people who matter to you both', 'Don’t set dates under pressure']),
  love: T('love', 'Love or dating', 5, [5, 7, 11], 'Venus', ['Be honest about what you are looking for', 'Let it unfold — don’t rush labels', 'Notice how you feel after time together']),
  reconcile: T('reconcile', 'Getting back together', 7, [2, 7, 11], 'Venus', ['Be clear what would need to be different this time', 'Talk in person, calmly, without an audience', 'Give it time before deciding']),
  separation: T('separation', 'A separation', 7, [1, 6, 10, 12], 'Saturn', ['Get independent advice before signing anything', 'Keep children and finances out of arguments', 'Lean on people you trust'], [2, 7, 11]),
  children: T('children', 'Children or pregnancy', 5, [2, 5, 11], 'Jupiter', ['Talk it through with your partner and your doctor', 'Keep routines steady for everyone', 'Ask for help where you need it']),
  health: T('health', 'Health or recovery', 1, [1, 5, 11], 'Sun', ['For health decisions, speak with a doctor or qualified professional', 'Keep regular sleep and meal times', 'Build in rest before you feel you need it'], [6, 8, 12]),
  study: T('study', 'Studies or an exam', 4, [4, 9, 11], 'Mercury', ['Plan your preparation week by week', 'Practise under real exam conditions', 'Protect your sleep the week before']),
  legal: T('legal', 'A dispute or legal matter', 6, [1, 6, 11], 'Saturn', ['Get proper legal advice early', 'Keep every document and message', 'Ask whether a settlement would serve you better']),
  lost: T('lost', 'Something lost', 2, [2, 6, 11], 'Moon', ['Retrace your steps from the last time you had it', 'Ask the people who were there', 'Report it if it has value or is an ID']),
  friends: T('friends', 'Friends, a group or a wish', 11, [11], 'Jupiter', ['Say clearly what you hope for', 'Offer something before you ask', 'Give people time to respond']),
  spiritual: T('spiritual', 'A retreat or inner path', 12, [5, 9, 12], 'Ketu', ['Start small and see how it feels', 'Check the teacher or place carefully', 'Keep your everyday commitments covered']),
  general: T('general', 'A decision', 1, [1, 11], 'Moon', ['Focus on what you can control', 'Write down the pros and cons', 'Sleep on it before you commit'], [8, 12]),
};

/** Keyword rules: [pattern, weight]. Phrases score higher than single words. */
const RULES: Record<Exclude<PrashnaTopicId, 'general'>, Array<[RegExp, number]>> = {
  job: [[/\b(job|jobs|role|position|interview|hired|hire|hiring|employer|boss|promotion|promoted|raise|salary|resign|quit|fired|layoff|laid off|career|offer letter|new post|appointment)\b/, 3], [/\b(work|office|manager|team)\b/, 1]],
  business: [[/\b(business|startup|start-up|company|client|clients|customer|deal|contract|pitch|launch|venture|partnership|co-?founder|investor|funding round|tender|proposal|negotiation|negotiate)\b/, 3], [/\b(sell|sale|product|project)\b/, 1.5]],
  money: [[/\b(money|invest|investment|investing|stock|stocks|shares|crypto|bitcoin|loan|mortgage|debt|credit|profit|gain|gains|income|bonus|inheritance|savings|finances|financial|pay back|repay|lottery)\b/, 3], [/\b(buy|purchase|afford|cost|price)\b/, 1]],
  property: [[/\b(flat|apartment|house|home|property|lease|landlord|rent|renting|real estate|plot|land|buy a home|buy the house|sign the lease)\b/, 3]],
  moving: [[/\b(move|moving|relocate|relocation|emigrate|settle in|new city|move to|move abroad)\b/, 3.5]],
  'travel-short': [[/\b(trip|travel|travelling|traveling|journey|flight|fly|holiday|vacation|weekend away|drive to|visit)\b/, 3]],
  'travel-abroad': [[/\b(abroad|overseas|foreign|visa|green card|work permit|emigrate|another country|international)\b/, 3.5]],
  marriage: [[/\b(marry|marriage|married|wedding|engaged|engagement|propose|proposal|husband|wife|spouse|fianc[eé]e?)\b/, 3.5]],
  love: [[/\b(love|dating|date|crush|boyfriend|girlfriend|relationship|attracted|romance|feelings for|like me|into me|soulmate)\b/, 3]],
  reconcile: [[/\b(ex|come back|get back together|back together|reconcile|reconciliation|return to me|forgive|make up with)\b/, 4]],
  separation: [[/\b(divorce|separate|separation|break up|breakup|leave him|leave her|leave my|end the relationship|split up)\b/, 4]],
  children: [[/\b(baby|pregnant|pregnancy|conceive|conception|ivf|fertility|child|children|kid|kids|son|daughter|adopt|adoption)\b/, 3.5]],
  health: [[/\b(health|healthy|ill|illness|sick|disease|surgery|operation|doctor|treatment|recover|recovery|heal|healing|pain|symptom|diagnosis|hospital|therapy|medication|burnout|fatigue|tired|sleep)\b/, 3]],
  study: [[/\b(exam|exams|test|study|studies|course|degree|university|college|school|admission|scholarship|thesis|phd|master'?s|certification|learn)\b/, 3]],
  legal: [[/\b(court|case|lawsuit|sue|sued|lawyer|legal|judge|dispute|claim|police|tribunal|settlement|custody|appeal)\b/, 3.5]],
  lost: [[/\b(lost|lose|missing|find my|found|misplaced|stolen|theft|where is my|where are my)\b/, 4]],
  friends: [[/\b(friend|friends|friendship|group|community|network|wish|hope)\b/, 2]],
  spiritual: [[/\b(retreat|meditation|spiritual|ashram|pilgrimage|teacher|guru|monastery|faith|calling)\b/, 3]],
};

/** Phrases that resolve common overlaps (e.g. "job abroad" is still about the job; "move abroad" about moving). */
const BOOSTS: Array<[RegExp, PrashnaTopicId, number]> = [
  [/\b(job|role|position|offer) (in|at|abroad|overseas)\b/, 'job', 2],
  [/\bmove (to|abroad|overseas|countries|country)\b/, 'moving', 2],
  [/\b(sell|selling) (my|the|our) (house|flat|apartment|home|property)\b/, 'property', 3],
  [/\b(business|work) (trip|travel)\b/, 'travel-short', 2],
  [/\bget (him|her|them) back\b/, 'reconcile', 3],
  [/\b(sign|signing) (the )?(contract|deal|agreement)\b/, 'business', 2],
];

export interface TopicReading {
  topic: PrashnaTopic;
  /** Words in the question that decided the topic. */
  matched: string[];
  /** 0..1: how clearly the words point at this topic (1 = only this topic matched). */
  clarity: number;
  /** Runner-up topic, when it scored close — shown as an alternative. */
  alternative?: PrashnaTopic;
}

export function readQuestionTopic(question: string): TopicReading {
  const q = ` ${question.toLowerCase().replace(/[’']/g, "'")} `;
  const scores = new Map<PrashnaTopicId, { score: number; words: string[] }>();
  const add = (id: PrashnaTopicId, w: number, word: string) => {
    const s = scores.get(id) ?? { score: 0, words: [] };
    s.score += w;
    if (!s.words.includes(word)) s.words.push(word);
    scores.set(id, s);
  };
  for (const [id, rules] of Object.entries(RULES) as Array<[PrashnaTopicId, Array<[RegExp, number]>]>) {
    for (const [re, w] of rules) {
      const g = new RegExp(re.source, 'g');
      for (const m of q.matchAll(g)) add(id, w, m[0].trim());
    }
  }
  for (const [re, id, w] of BOOSTS) {
    const m = q.match(re);
    if (m) add(id, w, m[0].trim());
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  if (!ranked.length) return { topic: PRASHNA_TOPICS.general, matched: [], clarity: 0 };
  const [bestId, best] = ranked[0];
  const second = ranked[1];
  const total = ranked.reduce((s, [, v]) => s + v.score, 0);
  return {
    topic: PRASHNA_TOPICS[bestId],
    matched: best.words,
    clarity: best.score / total,
    alternative: second && second[1].score >= best.score * 0.6 ? PRASHNA_TOPICS[second[0]] : undefined,
  };
}

export const PRASHNA_TOPIC_LIST: PrashnaTopic[] = Object.values(PRASHNA_TOPICS);
