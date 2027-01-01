import raw from './foods.json';
import { all, db, changed, getKv, one, run, setKv } from './db';
import { buildSearch, costOf, FoodIndex, indexFoods, macrosFor, nameOf, Price, Prices, recipeResult, SearchIndex } from '../core/food';
import { Plan } from '../core/planner';
import { calcTargets, Targets } from '../core/targets';
import { Food, FoodState, Macros, Profile, Slot } from '../core/types';
import { addDays, dayKey, weekStart } from '../core/units';

const BUNDLED = raw as Food[];
let foods: FoodIndex = indexFoods(BUNDLED);
const baseSearch = buildSearch(BUNDLED);
let search: SearchIndex = baseSearch;
export const getFoods = () => foods;
export const getSearch = () => search;

type FoodRow = { id: string; name: string; state: FoodState; k: number; p: number; f: number; c: number; source: string };
/** Adds the user's foods and recipes to the bundled list. Call after either changes. */
export function reloadFoods() {
  const mine: Food[] = all<FoodRow>('SELECT * FROM foods').map((r) => ({ i: r.id, n: r.name, g: 15, s: r.state, k: r.k, p: r.p, f: r.f, c: r.c }));
  foods = indexFoods([...BUNDLED, ...mine]);
  const prices = getPrices();
  const dishes: Food[] = all<{ id: string; name: string; cooked: number }>('SELECT * FROM recipes').map((r) => {
    const m = recipeResult(recipeItems(r.id), r.cooked, prices, foods).per100;
    return { i: r.id, n: r.name, g: 16, s: 'c', ...m };
  });
  dishes.forEach((f) => foods.set(f.i, f));
  search = [...buildSearch([...mine, ...dishes]), ...baseSearch];
}
export function sourceOf(f: Food): string {
  if (f.i[0] === 'F') return `FAO/INFOODS West African Food Composition Table 2019, code ${f.i.slice(1)}`;
  if (f.i[0] === 'U') return `USDA FoodData Central, SR Legacy, id ${f.i.slice(1)}`;
  if (f.i[0] === 'R') return 'Worked out from your recipe';
  return `Added by you: ${one<{ source: string }>('SELECT source FROM foods WHERE id = ?', f.i)?.source || 'no source given'}`;
}

export const getProfile = () => getKv<Profile>('profile');
export function saveProfile(p: Profile, why: string) {
  const old = getProfile();
  setKv('profile', p);
  const t = calcTargets(p);
  const last = one<{ kcal: number; protein: number }>('SELECT kcal, protein FROM targets ORDER BY id DESC LIMIT 1');
  if (!last || last.kcal !== t.kcal || last.protein !== t.protein)
    run('INSERT INTO targets (day, kcal, protein, fat, carbs, maintenance, why) VALUES (?,?,?,?,?,?,?)', dayKey(), t.kcal, t.protein, t.fat, t.carbs, t.maintenance, why);
  if (!old || old.weightKg !== p.weightKg)
    run('INSERT INTO weights (day, kg) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET kg = excluded.kg', dayKey(), p.weightKg);
}
export const getTargets = (p: Profile): Targets => calcTargets(p);

export type Entry = Macros & { id: number; day: string; slot: Slot; food_id: string | null; name: string; state: FoodState; grams: number | null; cost: number | null; est: number; at: string };
export const dayLog = (day: string) => all<Entry>('SELECT * FROM log WHERE day = ? ORDER BY id', day);
/** Values are copied into the entry, so later edits to a food never change past days. */
export function addLog(day: string, slot: Slot, food: Food, grams: number, est = false) {
  const m = macrosFor(food, grams);
  run('INSERT INTO log (day, slot, food_id, name, state, grams, k, p, f, c, cost, est, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    day, slot, food.i, nameOf(food), food.s, grams, m.k, m.p, m.f, m.c, foodCost(food.i, grams), est ? 1 : 0, new Date().toISOString());
}
export function addQuick(day: string, slot: Slot, name: string, k: number, p: number) {
  run('INSERT INTO log (day, slot, food_id, name, state, grams, k, p, f, c, cost, est, at) VALUES (?,?,NULL,?,?,NULL,?,?,0,0,NULL,1,?)', day, slot, name, 's', k, p, new Date().toISOString());
}
export const removeLog = (id: number) => run('DELETE FROM log WHERE id = ?', id);
export function updateLog(e: Entry, grams: number, slot: Slot) {
  const s = e.grams ? grams / e.grams : 1;
  run('UPDATE log SET grams = ?, slot = ?, k = ?, p = ?, f = ?, c = ?, cost = ? WHERE id = ?', grams, slot, e.k * s, e.p * s, e.f * s, e.c * s, e.cost === null ? null : e.cost * s, e.id);
}
export type PastMeal = { day: string; slot: Slot; names: string; k: number; n: number };
export const pastMeals = (today: string) =>
  all<PastMeal>(`SELECT day, slot, GROUP_CONCAT(name, ' · ') AS names, SUM(k) AS k, COUNT(*) AS n FROM log WHERE day >= ? GROUP BY day, slot ORDER BY day DESC, MAX(id) DESC LIMIT 30`, addDays(today, -30));
export function copyMeal(from: { day: string; slot: Slot }, day: string, slot: Slot) {
  run(`INSERT INTO log (day, slot, food_id, name, state, grams, k, p, f, c, cost, est, at) SELECT ?, ?, food_id, name, state, grams, k, p, f, c, cost, est, ? FROM log WHERE day = ? AND slot = ? ORDER BY id`,
    day, slot, new Date().toISOString(), from.day, from.slot);
}
export type Recent = { food_id: string; grams: number; n: number };
export const recentFoods = () =>
  all<Recent>(`SELECT food_id, grams, (SELECT COUNT(*) FROM log b WHERE b.food_id = a.food_id) AS n FROM log a WHERE food_id IS NOT NULL AND id IN (SELECT MAX(id) FROM log GROUP BY food_id) ORDER BY id DESC LIMIT 25`);
export const lastGrams = (id: string) => one<{ grams: number }>('SELECT grams FROM log WHERE food_id = ? ORDER BY id DESC LIMIT 1', id)?.grams ?? null;

export const favs = () => all<{ food_id: string }>('SELECT food_id FROM favs').map((r) => r.food_id);
export const toggleFav = (id: string) =>
  one('SELECT 1 AS x FROM favs WHERE food_id = ?', id) ? run('DELETE FROM favs WHERE food_id = ?', id) : run('INSERT INTO favs (food_id) VALUES (?)', id);

export const getPrices = (): Prices => new Map(all<Price>('SELECT * FROM prices').map((p) => [p.food_id, p]));
export function setPrice(id: string, amount: number, grams: number, label: string) {
  run('INSERT INTO prices (food_id, amount, grams, label, updated) VALUES (?,?,?,?,?) ON CONFLICT(food_id) DO UPDATE SET amount = excluded.amount, grams = excluded.grams, label = excluded.label, updated = excluded.updated', id, amount, grams, label, dayKey());
  // Food logged this week before its price was known gets its cost now. Costs already saved stay as they were.
  for (const e of all<{ id: number; food_id: string; grams: number }>('SELECT id, food_id, grams FROM log WHERE cost IS NULL AND food_id IS NOT NULL AND grams IS NOT NULL AND day >= ?', weekStart(dayKey()))) {
    const c = foods.has(e.food_id) ? foodCost(e.food_id, e.grams) : null;
    if (c !== null) run('UPDATE log SET cost = ? WHERE id = ?', c, e.id);
  }
}
export const removePrice = (id: string) => run('DELETE FROM prices WHERE food_id = ?', id);
/** Cost of a food, or of a share of a recipe, from the user's prices. */
export function foodCost(id: string, grams: number): number | null {
  const prices = getPrices();
  if (id[0] !== 'R') return costOf(id, grams, prices, foods);
  const r = one<{ cooked: number }>('SELECT cooked FROM recipes WHERE id = ?', id);
  if (!r) return null;
  const c = recipeResult(recipeItems(id), r.cooked, prices, foods).cost;
  return c === null ? null : (c * grams) / r.cooked;
}
/** Money used is the priced part of what was logged since Monday. */
export function weekMoney(day: string) {
  const from = weekStart(day);
  return one<{ used: number; unpriced: number }>('SELECT COALESCE(SUM(cost), 0) AS used, COALESCE(SUM(cost IS NULL), 0) AS unpriced FROM log WHERE day >= ? AND day <= ?', from, addDays(from, 6))!;
}

export function saveCustomFood(id: string | null, f: { name: string; state: FoodState; source: string } & Macros) {
  const key = id ?? `C${Date.now()}`;
  run('INSERT INTO foods (id, name, state, k, p, f, c, source) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, state = excluded.state, k = excluded.k, p = excluded.p, f = excluded.f, c = excluded.c, source = excluded.source', key, f.name, f.state, f.k, f.p, f.f, f.c, f.source);
  reloadFoods(); changed();
  return key;
}
export const recipeItems = (id: string) => all<{ food_id: string; grams: number }>('SELECT food_id, grams FROM recipe_items WHERE recipe_id = ? ORDER BY id', id);
export const recipes = () => all<{ id: string; name: string; cooked: number }>('SELECT * FROM recipes ORDER BY name');
export function saveRecipe(id: string | null, name: string, cooked: number, items: { food_id: string; grams: number }[]) {
  const key = id ?? `R${Date.now()}`;
  db.withTransactionSync(() => {
    db.runSync('INSERT INTO recipes (id, name, cooked) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, cooked = excluded.cooked', [key, name, cooked]);
    db.runSync('DELETE FROM recipe_items WHERE recipe_id = ?', [key]);
    items.forEach((i) => db.runSync('INSERT INTO recipe_items (recipe_id, food_id, grams) VALUES (?,?,?)', [key, i.food_id, i.grams]));
  });
  reloadFoods(); changed();
  return key;
}
export function removeRecipe(id: string) {
  db.withTransactionSync(() => { db.runSync('DELETE FROM recipes WHERE id = ?', [id]); db.runSync('DELETE FROM recipe_items WHERE recipe_id = ?', [id]); db.runSync('DELETE FROM favs WHERE food_id = ?', [id]); });
  reloadFoods(); changed();
}

export const getPlan = () => getKv<Plan>('plan');
export const setPlan = (p: Plan | null) => { setKv('plan', p); setKv('ticks', []); };
