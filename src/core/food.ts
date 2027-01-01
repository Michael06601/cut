import { AllergyId, Food, Macros, Profile } from './types';

export const macrosFor = (f: Macros, grams: number): Macros => ({
  k: (f.k * grams) / 100, p: (f.p * grams) / 100, f: (f.f * grams) / 100, c: (f.c * grams) / 100,
});
export const addMacros = (list: Macros[]): Macros =>
  list.reduce((t, m) => ({ k: t.k + m.k, p: t.p + m.p, f: t.f + m.f, c: t.c + m.c }), { k: 0, p: 0, f: 0, c: 0 });

export type FoodIndex = Map<string, Food>;
export const indexFoods = (list: Food[]): FoodIndex => new Map(list.map((f) => [f.i, f]));

/** `grams` is the weight as bought, so shells, peel and bones are included. */
export type Price = { food_id: string; amount: number; grams: number; label: string; updated: string };
export type Prices = Map<string, Price>;

/** Price of one gram of the part you eat. */
export const pricePerGram = (p: Price, f: Food) => p.amount / (p.grams * (f.s === 'c' ? 1 : f.e ?? 1));

/**
 * Cost of a weight of food from the user's own prices, or null when no price is
 * known. A cooked food without a price uses the price of the raw food it came from.
 */
export function costOf(id: string, grams: number, prices: Prices, foods: FoodIndex): number | null {
  const f = foods.get(id);
  if (!f) return null;
  const own = prices.get(id);
  if (own) return grams * pricePerGram(own, f);
  if (f.r && f.y) {
    const raw = foods.get(f.r), rp = prices.get(f.r);
    if (raw && rp) return (grams / f.y) * pricePerGram(rp, raw);
  }
  return null;
}
export const costPer30gProtein = (id: string, prices: Prices, foods: FoodIndex): number | null => {
  const f = foods.get(id);
  if (!f || f.p <= 0) return null;
  return costOf(id, 3000 / f.p, prices, foods);
};

export type Ingredient = { food_id: string; grams: number };
export type RecipeResult = { per100: Macros; total: Macros; cost: number | null; unpriced: string[] };
/** Per 100 g of the finished dish: ingredient totals divided by the cooked weight. */
export function recipeResult(items: Ingredient[], cookedGrams: number, prices: Prices, foods: FoodIndex): RecipeResult {
  const known = items.filter((i) => foods.has(i.food_id));
  const total = addMacros(known.map((i) => macrosFor(foods.get(i.food_id)!, i.grams)));
  const s = cookedGrams > 0 ? 100 / cookedGrams : 0;
  const costs = known.map((i) => costOf(i.food_id, i.grams, prices, foods));
  return {
    total,
    per100: { k: total.k * s, p: total.p * s, f: total.f * s, c: total.c * s },
    cost: costs.some((c) => c === null) ? null : costs.reduce<number>((a, c) => a + c!, 0),
    unpriced: known.filter((_, n) => costs[n] === null).map((i) => i.food_id),
  };
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const nameOf = (f: Food) => f.d ?? f.n;
type Row = { f: Food; name: string; all: string };
export type SearchIndex = Row[];
export const buildSearch = (list: Food[]): SearchIndex =>
  list.map((f) => ({ f, name: norm(nameOf(f)), all: norm(`${f.d ?? ''} ${f.a ?? ''} ${f.n}`) }));

/** Shown before other close matches. */
const STAPLES = new Set(['F01_037', 'F01_038', 'F01_045', 'F03_027', 'F03_028', 'F08_001', 'F08_002', 'F09_003', 'F07_028', 'F02_020', 'F02_042']);
const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
/** Every typed word must start a word in the food's name or its local names. */
export function searchFoods(index: SearchIndex, query: string, boost: (id: string) => number = () => 0, limit = 40): Food[] {
  const words = norm(query).split(/[^a-z0-9%]+/).filter(Boolean).map(singular);
  if (!words.length) return [];
  const hits: { f: Food; s: number }[] = [];
  for (const r of index) {
    let s = 0, ok = true;
    for (const w of words) {
      const at = r.all.indexOf(w);
      if (at < 0) { ok = false; break; }
      let start = at === 0 || !/[a-z0-9]/.test(r.all[at - 1]);
      for (let i = at; !start && i >= 0; i = r.all.indexOf(w, i + 1)) start = !/[a-z0-9]/.test(r.all[i - 1]);
      if (!start) { ok = false; break; }
      s += 10;
      if (r.name.startsWith(w)) s += 12;
      if (new RegExp(`(^|[^a-z0-9])${w}s?([^a-z0-9]|$)`).test(r.name)) s += 8;
    }
    if (!ok) continue;
    if (r.f.t) s += 30;
    if (STAPLES.has(r.f.i)) s += 6;
    if (r.f.i[0] === 'C' || r.f.i[0] === 'R') s += 35;
    else if (r.f.i[0] === 'F') s += 6;
    s += boost(r.f.i) - r.name.length / 12;
    hits.push({ f: r.f, s });
  }
  return hits.sort((a, b) => b.s - a.s).slice(0, limit).map((h) => h.f);
}

const ALLERGEN: Record<AllergyId, RegExp> = {
  egg: /(?<!garden )\begg(?!plant| ?plant|s?ell)|omelet|mayonnaise|meringue|custard/i,
  milk: /\bmilk(?!fish|weed)|cheese|butter(?!nut| ?bean|bur)|yogh?urt|cream|whey|casein|custard|ovaltine|nono|ghee/i,
  fish: /fish(?! ?berry)|mackerel|sardine|tuna|tilapia|carp\b|cod\b|anchov|barracuda|mullet|perch|salmon|herring|\bsnapper|trout|haddock|bayad|mormyrid|shiny-nose|mahi/i,
  shellfish: /shrimp|crab|crayfish|lobster|prawn|oyster|clam|mussel|scallop|snail|whelk|squid|octopus|mollusk|crustacean/i,
  groundnut: /groundnut|peanut/i,
  nuts: /cashew|almond|walnut|pecan|hazelnut|pistachio|macadamia|brazilnut|mixed nuts|\bnuts\b/i,
  soya: /soya|soy\b|soybean|tofu|tempeh|miso\b/i,
  wheat: /wheat|bread|macaroni|spaghetti|noodle|pasta|biscuit|cake|cracker|semolina|couscous|flour, white|bun\b|roll\b|cookie|doughnut|pastry/i,
  sesame: /sesame|benniseed|tahini/i,
};
const wordsOf = (s: string) => s.split(/[,;\n]+/).map((x) => norm(x).trim()).filter((x) => x.length > 2);
const textOf = (f: Food) => norm(`${f.d ?? ''} ${f.a ?? ''} ${f.n}`);
const mentions = (f: Food, words: string[]) => { const t = textOf(f); return words.some((w) => t.includes(singular(w))); };

/** Names the allergy a food may trigger, or null. A name match only: labels must still be checked. */
export function allergyHit(f: Food, p: Pick<Profile, 'allergies' | 'otherAllergy'>): string | null {
  const t = `${f.n} ${f.d ?? ''}`;
  for (const a of p.allergies) if (ALLERGEN[a].test(t) && !(a === 'milk' && /coconut milk|peanut butter/i.test(t))) return a;
  const other = wordsOf(p.otherAllergy);
  return other.find((w) => textOf(f).includes(singular(w))) ?? null;
}
export const isDisliked = (f: Food, p: Pick<Profile, 'dislikes'>) => mentions(f, wordsOf(p.dislikes));
export const isLiked = (f: Food, p: Pick<Profile, 'likes' | 'easyToBuy'>) => mentions(f, wordsOf(`${p.likes},${p.easyToBuy}`));
