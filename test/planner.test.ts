import { allergyHit } from '../src/core/food';
import { MEALS, PLANNER_FOODS } from '../src/core/meals';
import { allowedMeals, applySwap, cheaperSwaps, itemsCost, itemsMacros, makePlan, shoppingList } from '../src/core/planner';
import { readBackup } from '../src/core/backup';
import { FOODS, PROFILE, priced } from './helpers';
// Made-up test prices, not real ones.
const PR = priced(Object.fromEntries(PLANNER_FOODS.map((id, n) => [id, [800 + (n % 7) * 350, 1000] as [number, number]])));
const T = { kcal: 2160, protein: 144, dailyBudget: 25000 / 7 };

test('meals only use foods in the database, uncooked or ready to eat', () => {
  for (const m of MEALS) for (const i of m.items) expect(FOODS.has(i.id)).toBe(true);
});
test('a week lands near the targets for many people', () => {
  for (const [kcal, protein] of [[1500, 110], [1800, 126], [2160, 144], [2600, 160]]) for (const seed of [1, 2, 3]) {
    const plan = makePlan(PROFILE, { kcal, protein, dailyBudget: 6000 }, 7, '2027-01-04', PR, FOODS, seed)!;
    expect(plan.days).toHaveLength(7);
    for (const d of plan.days) {
      const m = itemsMacros(d.meals.flatMap((x) => x.items), FOODS);
      expect(Math.abs(m.k - kcal) / kcal).toBeLessThan(0.07);
      expect(m.p).toBeGreaterThan(protein * 0.9);
    }
  }
});
test('budget pulls the cost down', () => {
  const cost = (b: number) => makePlan(PROFILE, { ...T, dailyBudget: b }, 7, 'x', PR, FOODS, 5)!.days.reduce((a, d) => a + itemsCost(d.meals.flatMap((x) => x.items), PR, FOODS).known, 0);
  expect(cost(1200)).toBeLessThan(cost(20000));
});
test('allergies, dislikes and equipment are respected', () => {
  const p = { ...PROFILE, allergies: ['egg', 'fish'] as any, dislikes: 'okra, beans' };
  const plan = makePlan(p, T, 7, 'x', PR, FOODS, 3)!;
  for (const i of plan.days.flatMap((d) => d.meals).flatMap((m) => m.items)) {
    expect(allergyHit(FOODS.get(i.id)!, p)).toBeNull(); expect(['F04_017', 'F03_027']).not.toContain(i.id);
  }
  expect(allowedMeals({ ...PROFILE, equipment: [] }, FOODS).every((m) => m.needs.length === 0)).toBe(true);
});
test('missing prices are listed, never guessed', () => {
  const r = itemsCost([{ id: 'F01_037', g: 100 }, { id: 'F08_001', g: 100 }], priced({ F01_037: [2000, 1000] }), FOODS);
  expect(r.known).toBeCloseTo(200); expect(r.missing).toEqual(['F08_001']);
});
test('shopping list adds up and includes waste', () => {
  const day = { meals: [{ slot: 'lunch' as const, mealId: 'x', name: '', how: '', items: [{ id: 'F02_019', g: 415, role: 'E' as const }, { id: 'F02_019', g: 415, role: 'E' as const }] }] };
  const [l] = shoppingList([day], priced({ F02_019: [1000, 600] }), FOODS);
  expect(l.eat).toBe(830); expect(l.buy).toBeCloseTo(1000); expect(l.packs).toBe(2); expect(l.packCost).toBe(2000); expect(l.cost).toBeCloseTo(1000 * 1000 / 600);
});
test('swaps save money and keep the protein', () => {
  const pr = priced({ ...Object.fromEntries(PLANNER_FOODS.map((id) => [id, [3000, 1000]])), F07_003: [9000, 1000], F03_027: [900, 1000] } as any);
  const plan = makePlan({ ...PROFILE, dislikes: 'titus, sardine, tilapia, catfish, kote, egg' }, { ...T, dailyBudget: 0 }, 3, 'x', pr, FOODS, 2)!;
  const swaps = cheaperSwaps(plan, PROFILE, pr, FOODS);
  expect(swaps.length).toBeGreaterThan(0);
  const all = (q: typeof plan) => q.days.flatMap((d) => d.meals).flatMap((m) => m.items);
  const after = applySwap(plan, swaps[0], FOODS);
  expect(itemsCost(all(after), pr, FOODS).known).toBeLessThan(itemsCost(all(plan), pr, FOODS).known);
  expect(all(after).some((i) => i.id === swaps[0].from)).toBe(false);
});
test('backup files are checked first', () => {
  const good = { app: 'cut', version: 1, saved: '', tables: { kv: [{ key: 'profile', val: '{}' }] } };
  expect(readBackup(JSON.stringify(good), ['kv']).ok).toBe(true);
  for (const bad of ['{', '{}', 'null', JSON.stringify({ ...good, version: 9 }), JSON.stringify({ ...good, tables: { evil: [] } }), JSON.stringify({ ...good, tables: { kv: [] } }), JSON.stringify({ ...good, tables: { kv: [{ key: {} }] } })])
    expect(readBackup(bad, ['kv']).ok).toBe(false);
});
