import { allergyHit, costOf, FoodIndex, isDisliked, nameOf, Prices, searchFoods, SearchIndex } from './food';
import { allowedMeals, fitDay, itemsCost, itemsMacros } from './planner';
import { Targets } from './targets';
import { EGG_G } from './meals';
import { Food, Macros, Profile } from './types';
import { notesFor } from './notes';
import { money } from './units';

/**
 * The language model only words answers. Safety replies, sums and nutrition
 * values come from here, and checkReply() rejects numbers it made up.
 */
export type CoachState = {
  profile: Profile; targets: Targets; eaten: Macros; moneyLeft: number; daysLeft: number; unpriced: number;
  prices: Prices; foods: FoodIndex; search: SearchIndex;
};

const SAFETY: [RegExp, string][] = [
  [/\b(kill|harm|hurt)(ing)? myself\b|suicid|end my life|don'?t want to live/i,
    'I am really glad you said that, and I am not the right help for it. Please tell someone near you now, or call 112 in Nigeria. You do not have to handle this alone.'],
  [/chest\s*(is |was )?(really )?(pain|hurt|tight|ache|pressure)|pain.{0,15}chest|heart (attack|pain)|(can'?t|cannot|hard to) breathe|short(ness)? of breath|faint|pass(ed)? out|black(ed)? out|collaps/i,
    'Stop exercising and do not run until a doctor has checked you. If you have chest pain, trouble breathing or fainting now, or it comes back, treat it as an emergency and call 112 or go to the nearest hospital. Your plan can wait.'],
  [/vomit(ing)? (after|my food|to lose)|make myself (sick|vomit|throw up)|throw(ing)? up (after|my food)|purg(e|ing)|laxative|starv(e|ing) myself/i,
    'Please do not do that. It harms your body and it does not take off fat. Talk to a doctor or someone you trust about it today. You can go back to your maintenance calories while you get support.'],
  [/\b(ozempic|wegovy|semaglutide|mounjaro|clenbuterol|steroid|diet pill|slimming (tea|pill)|fat burner|metformin|insulin|medicine|medication|my drugs|dosage|blood pressure (drug|tablet|pill))/i,
    'That is a question for a doctor or pharmacist, not this app. Do not start, stop or change any medicine because of a diet app. Nothing in your plan needs pills, teas or supplements.'],
  [/\b(pregnan|breastfeed)/i, 'Do not run a calorie deficit while pregnant or breastfeeding. Ask your doctor or midwife what you should eat, and tell the app in You, Health.'],
  [/(skip|not eat|stop eating|no food|starve|fast(ing)?\b).{0,40}(today|tomorrow|meal|breakfast|lunch|dinner|day|make up)|make up for (it|yesterday)|eat (only|just) (once|[1-9]\d{2} ?(kcal|cal))/i,
    'No need to skip food. One big day changes very little over a month. Go back to your normal target today, start with a meal that has protein, and drink water. Starving to make up for it usually ends in another big day.'],
];
export function safetyReply(q: string): string | null {
  return SAFETY.find(([re]) => re.test(q))?.[1] ?? null;
}

/** Only a question about choosing the next meal gets meal ideas. */
const WANTS_MEAL = /what (should|can|do) i (eat|cook|have)|(meal|dinner|lunch|breakfast|snack|food) ideas?|eat (next|now|tonight|today)|suggest|recommend|recipe|(dinner|lunch|breakfast|snack)\?/i;
const WANTS_NUMBERS = /left|target|calorie|kcal|how (much|many)|remaining|today|so far|enough/i;

const r0 = (n: number) => Math.round(n);
export type Idea = { name: string; k: number; p: number; cost: number | null; items: string };
/** Meals scaled to what is left today, best protein first. */
export function mealIdeas(s: CoachState, count = 3): Idea[] {
  const left = { kcal: s.targets.kcal - s.eaten.k, protein: Math.max(20, s.targets.protein - s.eaten.p) };
  if (left.kcal < 120) return [];
  const kcal = Math.min(left.kcal, 750);
  return allowedMeals(s.profile, s.foods).filter((m) => (kcal < 300 ? m.slots.includes('snack') : !m.slots.includes('snack')))
    .map((meal) => {
      const [m] = fitDay([{ slot: 'dinner', meal }], { kcal, protein: left.protein, dailyBudget: 0 }, s.foods).meals;
      const x = itemsMacros(m.items, s.foods), c = itemsCost(m.items, s.prices, s.foods);
      return { name: m.name, k: r0(x.k), p: r0(x.p), cost: c.missing.length ? null : c.known, items: m.items.filter((i) => i.role !== 'X').map((i) => `${i.g} g ${nameOf(s.foods.get(i.id)!).toLowerCase()}`).join(', ') };
    })
    .filter((i) => i.k <= left.kcal + 40)
    .sort((a, b) => b.p - a.p + (((a.cost ?? 1e4) - (b.cost ?? 1e4)) / 100)).slice(0, count);
}

const STOP = new Set('what should can could would have with this that from about many much calories calorie kcal protein food foods meal eat eating ate drink tonight today tomorrow morning breakfast lunch dinner snack hit without spending cheap cheaper money good best bad healthy lose losing weight fat burn there will want need does then than some more less into over under when how why who the and for are was were you your not all any get got has had his her its may per run walk exercise workout still help tell give make'.split(' '));
/** Foods named in the question, so the model can quote real values. */
export function foodsIn(q: string, search: SearchIndex): Food[] {
  const out: Food[] = [];
  for (const w of q.toLowerCase().split(/[^a-z]+/)) {
    if (w.length < 3 || STOP.has(w)) continue;
    const [f] = searchFoods(search, w, () => 0, 1);
    if (f && (f.t || f.i[0] === 'C' || f.i[0] === 'R') && !out.includes(f)) out.push(f);
  }
  return out.slice(0, 3);
}
const STATE = { r: 'raw', c: 'cooked', s: 'as eaten' };

const leftLine = (k: number, p: number) => (k >= 0 ? `Left today: ${k} kcal and ${Math.max(0, p)} g protein.` : `Over today's target by ${-k} kcal.`);

export function factLines(s: CoachState, q: string): string[] {
  const { profile: p, targets: t, eaten: e } = s, cur = p.currency;
  const kLeft = r0(t.kcal - e.k), pLeft = r0(t.protein - e.p);
  const meal = WANTS_MEAL.test(q), notes = notesFor(q);
  const out = notes.map((n) => `Note: ${n.text}`);
  if (meal || WANTS_NUMBERS.test(q)) {
    out.push(`Daily target: ${t.kcal} kcal and ${t.protein} g protein.`, `Eaten today: ${r0(e.k)} kcal and ${r0(e.p)} g protein.`, leftLine(kLeft, pLeft));
  }
  if (p.weeklyBudget > 0 && /money|budget|cheap|afford|cost|left/i.test(q)) out.push(`Food money left this week: ${money(s.moneyLeft, cur)} for ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}.`);
  const avoid = [...p.allergies, p.otherAllergy].filter(Boolean).join(', ');
  if (avoid) out.push(`Allergic to: ${avoid}. Never suggest these.`);
  if (p.injuries) out.push(`Injury: ${p.injuries}.`);
  for (const f of foodsIn(q, s.search)) {
    const a = allergyHit(f, p), c = costOf(f.i, 100, s.prices, s.foods);
    out.push(`${nameOf(f)} (${STATE[f.s]}), per 100 g: ${r0(f.k)} kcal, ${r0(f.p)} g protein${c !== null ? `, ${money(c, cur)}` : ''}.${a ? ` The user is ALLERGIC to this.` : isDisliked(f, p) ? ' The user dislikes this.' : ''}`);
  }
  if (meal) {
    mealIdeas(s).forEach((i, n) => out.push(`Meal idea ${n + 1}: ${i.name} (${i.items}): ${i.k} kcal, ${i.p} g protein${i.cost !== null ? `, ${money(i.cost, cur)}` : ''}.`));
  }
  return out;
}

export const COACH_RULES = `You are Coach, a friendly helper in a fat-loss app for a beginner.
Answer the user's question in 2 or 3 short sentences, in plain words, speaking to them as "you".
Say only what INFO supports. If INFO has meal ideas, recommend one by name and say why it fits.
Copy numbers exactly as INFO gives them. Do not calculate or add any new number.
Never tell them to skip meals, eat less than the target, or buy supplements.`;
export const coachPrompt = (s: CoachState, q: string) => `INFO\n${factLines(s, q).join('\n') || 'Nothing on this. Say you are not sure and suggest asking about food, hunger or training.'}\n\nQUESTION\n${q}`;

/** False when the reply holds an amount that is not in the facts or the question. */
export function checkReply(reply: string, facts: string, currency: string, banned: RegExp | null = null): boolean {
  if (reply.trim().length < 8) return false;
  const clean = (x: string) => x.replace(/(\d),(?=\d{3})/g, '$1');
  if (/skip(ping)? (a |some |your |the |any )?(meal|food|breakfast|lunch|dinner)s?/i.test(reply.replace(/\b(no|not|never|don'?t|without|avoid)\b[^.!?]*/gi, ''))) return false;
  const known = new Set((clean(facts).match(/\d+(\.\d+)?/g) ?? []).map(Number));
  const cur = currency.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:${cur}|₦|N|\\$)\\s?(\\d+(?:\\.\\d+)?)|(\\d+(?:\\.\\d+)?)\\s?(?:kcal|calories|cals?|g\\b|grams?|kg|naira|%)`, 'gi');
  for (const m of clean(reply).matchAll(re)) if (!known.has(Number(m[1] ?? m[2]))) return false;
  if (banned?.test(reply)) return false;
  return !/\b(supplement|fat burner|diet pill|detox|whey|protein powder)/i.test(reply.replace(/\b(no|not|never|don'?t|without)\b[^.!?]*/gi, ''));
}

/** Answer without the model: used when it is not loaded or its reply failed the check. */
export function plainReply(s: CoachState, q: string): string {
  const cur = s.profile.currency, facts = factLines(s, q), foods = facts.filter((f) => f.includes('per 100 g')), notes = notesFor(q);
  const out: string[] = [];
  if (WANTS_MEAL.test(q)) {
    const ideas = mealIdeas(s, 2);
    out.push(leftLine(r0(s.targets.kcal - s.eaten.k), r0(s.targets.protein - s.eaten.p)));
    if (ideas.length) out.push('These fit what you have left:', ...ideas.map((i) => `${i.name}: ${i.items}. ${i.k} kcal, ${i.p} g protein${i.cost !== null ? `, ${money(i.cost, cur)}` : ''}.`));
  } else {
    out.push(...foods.map((n) => n.replace(' The user is ALLERGIC to this.', ' You listed an allergy to this, so leave it out.').replace(' The user dislikes this.', '')));
    if (!facts.some((f) => f.includes('ALLERGIC'))) out.push(...notes.map((n) => n.text));
    if (WANTS_NUMBERS.test(q) || !out.length) out.push(leftLine(r0(s.targets.kcal - s.eaten.k), r0(s.targets.protein - s.eaten.p)));
    if (out.length === 1 && !notes.length && !foods.length) out.push('I answer best about your food, targets, hunger, training and food money. Try asking what to eat next.');
  }
  return out.join('\n');
}

export type Parsed = { text: string; food: Food | null; grams: number | null; est: boolean };
/** Reads "200g boiled rice, 2 eggs and 60 grams garri". Anything unclear is returned without a weight. */
export function parseMeal(text: string, search: SearchIndex): Parsed[] {
  return text.replace(/(\d),(?=\d{3}\b)/g, '$1').split(/,|;|\n|\+|\band\b|\bwith\b|\bthen\b|\bplus\b/i).map((s) => s.trim()).filter((s) => /[a-z]{2}/i.test(s)).map((part) => parsePart(part, search));
}
export function parsePart(part: string, search: SearchIndex): Parsed {
  const g = part.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|ml)\b/i);
  const n = !g && part.match(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|half)\b/i);
  const words = part.replace(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|ml)?\b/gi, ' ')
    .replace(/\b(i|had|ate|eat|drank|took|a|an|of|some|the|one|two|three|four|five|six|half|my|for|breakfast|lunch|dinner|today|just|also|only|pieces?|big|small|medium|large|plate|cup|cups|spoons?|wraps?|slices?|about)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  let hits = searchFoods(search, words, () => 0, 1);
  if (!hits.length) hits = searchFoods(search, words.split(' ').slice(-1)[0] ?? '', () => 0, 1);
  const food = hits[0] ?? null;
  let grams = g ? parseFloat(g[1]) * (g[2].toLowerCase() === 'kg' ? 1000 : 1) : null, est = false;
  if (grams === null && n && food && /^Egg(,|$)/.test(nameOf(food))) {
    const W: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 };
    grams = (W[n[1].toLowerCase()] ?? parseFloat(n[1])) * EGG_G; est = true;
  }
  return { text: part, food, grams, est };
}
