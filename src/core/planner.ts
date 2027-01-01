import { EGG_G, EGG_ID, ENERGY_FOODS, MEALS, Meal, PROTEIN_FOODS, Role } from './meals';
import { addMacros, allergyHit, costOf, costPer30gProtein, FoodIndex, isDisliked, isLiked, macrosFor, Prices } from './food';
import { Macros, Profile, Slot } from './types';

export type PlanItem = { id: string; g: number; role: Role };
export type PlanMeal = { slot: Slot; mealId: string; name: string; how: string; items: PlanItem[] };
export type PlanDay = { meals: PlanMeal[] };
export type Plan = { created: string; start: string; days: PlanDay[] };
export type PlanTarget = { kcal: number; protein: number; dailyBudget: number };

/** Small seeded generator, so a plan can be repeated in tests. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const itemsMacros = (items: PlanItem[], foods: FoodIndex): Macros =>
  addMacros(items.map((i) => macrosFor(foods.get(i.id)!, i.g)));

/** `known` adds up only priced foods. `missing` lists the rest, so a partial total is never shown as complete. */
export function itemsCost(items: { id: string; g: number }[], prices: Prices, foods: FoodIndex) {
  let known = 0;
  const missing = new Set<string>();
  for (const i of items) {
    const c = costOf(i.id, i.g, prices, foods);
    if (c === null) missing.add(i.id); else known += c;
  }
  return { known, missing: [...missing] };
}

export function allowedMeals(p: Profile, foods: FoodIndex): Meal[] {
  return MEALS.filter((m) =>
    m.needs.every((any) => any.some((q) => p.equipment.includes(q))) &&
    m.items.every((i) => {
      const f = foods.get(i.id);
      return f && !allergyHit(f, p) && !isDisliked(f, p);
    }));
}

const roundG = (id: string, g: number) => {
  if (id === EGG_ID) return Math.max(1, Math.round(g / EGG_G)) * EGG_G;
  return g < 30 ? Math.max(1, Math.round(g)) : g < 60 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10;
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Scales the protein foods and the energy foods of a day so it lands on the calorie and protein targets. */
export function fitDay(meals: { slot: Slot; meal: Meal }[], t: PlanTarget, foods: FoodIndex): PlanDay {
  const sum = (role: Role) => addMacros(meals.flatMap((m) => m.meal.items).filter((i) => i.role === role).map((i) => macrosFor(foods.get(i.id)!, i.g)));
  const X = sum('X'), P = sum('P'), E = sum('E');
  const k = t.kcal - X.k, r = t.protein - X.p;
  const det = P.k * E.p - E.k * P.p;
  const sp = clamp(Math.abs(det) > 1 ? (k * E.p - E.k * r) / det : 1, 0.6, 2);
  const se = clamp(E.k > 0 ? (k - sp * P.k) / E.k : 1, 0.4, 2);
  return {
    meals: meals.map(({ slot, meal }) => ({
      slot, mealId: meal.id, name: meal.name, how: meal.how,
      items: meal.items.map((i) => ({ id: i.id, role: i.role, g: roundG(i.id, i.g * (i.role === 'P' ? sp : i.role === 'E' ? se : 1)) })),
    })),
  };
}

const pick = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];
const SLOT_ORDER: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/**
 * Tries many combinations for each day and keeps the best one. A lower score is
 * better: far from the targets, over budget, repeated or needing new ingredients all add to it.
 */
export function makePlan(p: Profile, t: PlanTarget, days: number, start: string, prices: Prices, foods: FoodIndex, seed: number, tries = 260): Plan | null {
  const ok = allowedMeals(p, foods);
  const bySlot = SLOT_ORDER.map((s) => ok.filter((m) => m.slots.includes(s)));
  if (bySlot.slice(0, 3).some((l) => !l.length)) return null;
  const r = rng(seed);
  const used = new Map<string, number>(), pantry = new Set<string>();
  const liked = new Set(ok.filter((m) => m.items.some((i) => i.role !== 'X' && isLiked(foods.get(i.id)!, p))).map((m) => m.id));
  const out: PlanDay[] = [];
  for (let d = 0; d < days; d++) {
    let best: PlanDay | null = null, bestScore = Infinity;
    const yesterday = new Set(out[d - 1]?.meals.map((m) => m.mealId));
    for (let n = 0; n < tries; n++) {
      const chosen = SLOT_ORDER.flatMap((slot, i) => (bySlot[i].length ? [{ slot, meal: pick(bySlot[i], r) }] : []));
      if (new Set(chosen.map((c) => c.meal.id)).size < chosen.length) continue;
      const day = fitDay(chosen, t, foods);
      const items = day.meals.flatMap((m) => m.items);
      const m = itemsMacros(items, foods), cost = itemsCost(items, prices, foods);
      let s = (Math.abs(m.k - t.kcal) / t.kcal) * 12 + (m.k > t.kcal * 1.05 ? 1 : 0);
      s += (Math.max(0, t.protein - m.p) / t.protein) * 8;
      if (t.dailyBudget > 0) s += (Math.max(0, cost.known - t.dailyBudget) / t.dailyBudget) * 9 + (cost.known / t.dailyBudget) * 0.35;
      s += cost.missing.length * 0.04;
      for (const c of chosen) {
        s += (used.get(c.meal.id) ?? 0) * 0.22 + (yesterday.has(c.meal.id) ? 0.25 : 0);
        if (liked.has(c.meal.id)) s -= 0.12;
      }
      for (const id of new Set(items.map((i) => i.id))) if (!pantry.has(id)) s += 0.035;
      if (s < bestScore) { bestScore = s; best = day; }
    }
    if (!best) return null;
    best.meals.forEach((m) => { used.set(m.mealId, (used.get(m.mealId) ?? 0) + 1); m.items.forEach((i) => pantry.add(i.id)); });
    out.push(best);
  }
  return { created: new Date().toISOString(), start, days: out };
}

export type ShopLine = { id: string; eat: number; buy: number; cost: number | null; packs: number | null; packCost: number | null };
/** Adds up a plan. `buy` includes peel, shells and bones. */
export function shoppingList(days: PlanDay[], prices: Prices, foods: FoodIndex): ShopLine[] {
  const eat = new Map<string, number>();
  for (const i of days.flatMap((d) => d.meals).flatMap((m) => m.items)) eat.set(i.id, (eat.get(i.id) ?? 0) + i.g);
  return [...eat].map(([id, g]) => {
    const f = foods.get(id)!, pr = prices.get(id);
    const buy = g / (f.e ?? 1);
    const packs = pr ? Math.ceil(buy / pr.grams - 0.02) : null;
    return { id, eat: g, buy, cost: costOf(id, g, prices, foods), packs, packCost: pr && packs !== null ? packs * pr.amount : null };
  }).sort((a, b) => foods.get(a.id)!.g - foods.get(b.id)!.g);
}

export type Swap = { from: string; to: string; saves: number };
/** Cheaper stand-ins that give the same protein (or the same energy), using only prices the user entered. */
export function cheaperSwaps(plan: Plan, p: Profile, prices: Prices, foods: FoodIndex): Swap[] {
  const lines = shoppingList(plan.days, prices, foods);
  const role = new Map(plan.days.flatMap((d) => d.meals).flatMap((m) => m.items).map((i) => [i.id, i.role]));
  const out: Swap[] = [];
  for (const l of lines) {
    if (l.cost === null || role.get(l.id) === 'X') continue;
    const pool = PROTEIN_FOODS.includes(l.id) ? PROTEIN_FOODS : ENERGY_FOODS.includes(l.id) ? ENERGY_FOODS : [];
    let best: Swap | null = null;
    for (const to of pool) {
      const f = foods.get(to)!;
      if (to === l.id || allergyHit(f, p) || isDisliked(f, p)) continue;
      const c = costOf(to, swapGrams(l.id, to, l.eat, foods), prices, foods);
      if (c !== null && c < l.cost * 0.85 && (!best || l.cost - c > best.saves)) best = { from: l.id, to, saves: l.cost - c };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.saves - a.saves).slice(0, 3);
}
export function swapGrams(from: string, to: string, g: number, foods: FoodIndex) {
  const key = PROTEIN_FOODS.includes(from) ? 'p' : 'k';
  return roundG(to, (g * foods.get(from)![key]) / foods.get(to)![key]);
}
export function applySwap(plan: Plan, s: Swap, foods: FoodIndex): Plan {
  return {
    ...plan,
    days: plan.days.map((d) => ({
      meals: d.meals.map((m) => {
        if (!m.items.some((i) => i.id === s.from)) return m;
        const items: PlanItem[] = [];
        for (const i of m.items) {
          const n = i.id === s.from ? { ...i, id: s.to, g: swapGrams(s.from, s.to, i.g, foods) } : i;
          const same = items.find((q) => q.id === n.id);
          if (same) same.g += n.g; else items.push({ ...n });
        }
        const f = foods.get(s.from)!, t = foods.get(s.to)!;
        const note = `with ${(t.d ?? t.n).toLowerCase()} instead of ${(f.d ?? f.n).toLowerCase()}`;
        return { ...m, items, name: `${m.name.split(' (')[0]} (${note})` };
      }),
    })),
  };
}
export { costPer30gProtein };
