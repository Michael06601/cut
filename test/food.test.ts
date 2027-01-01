import { addMacros, allergyHit, buildSearch, costOf, costPer30gProtein, macrosFor, nameOf, recipeResult, searchFoods } from '../src/core/food';
import { addDays, dayKey, money, parseNum, weekStart } from '../src/core/units';
import { FOODS, LIST, priced } from './helpers';
const S = buildSearch(LIST);
const top = (q: string) => nameOf(searchFoods(S, q)[0]);

test('macros from grams', () => {
  const m = macrosFor(FOODS.get('F01_038')!, 250); // FAO boiled rice: 115 kcal, 2.3 g protein per 100 g
  expect(m.k).toBeCloseTo(287.5); expect(m.p).toBeCloseTo(5.75);
  expect(addMacros([m, m]).k).toBeCloseTo(575);
});
test('cooked cost comes from the raw price and yield', () => {
  const pr = priced({ F01_037: [2000, 1000] });
  expect(costOf('F01_037', 100, pr, FOODS)).toBeCloseTo(200);
  expect(costOf('F01_038', 298, pr, FOODS)).toBeCloseTo(200); // 298 g boiled = 100 g raw at a yield of 2.98
  expect(costOf('F08_001', 50, pr, FOODS)).toBeNull();
});
test('peel and shell are paid for but not eaten', () => {
  const pr = priced({ F02_019: [1000, 1000] }); // yam, 83% edible
  expect(costOf('F02_019', 830, pr, FOODS)).toBeCloseTo(1000);
});
test('cost per 30 g protein', () => {
  const pr = priced({ F03_027: [1500, 1000] }); // 23.6 g protein per 100 g, so 127.1 g gives 30 g
  expect(costPer30gProtein('F03_027', pr, FOODS)).toBeCloseTo(190.68, 1);
  expect(costPer30gProtein('F11_003', pr, FOODS)).toBeNull();
});
test('recipe per cooked weight', () => {
  const pr = priced({ F01_037: [2000, 1000] });
  const r = recipeResult([{ food_id: 'F01_037', grams: 300 }, { food_id: 'F11_003', grams: 20 }], 900, pr, FOODS);
  expect(r.total.k).toBeCloseTo(344 * 3 + 180); expect(r.per100.k).toBeCloseTo((344 * 3 + 180) / 9);
  expect(r.cost).toBeNull(); expect(r.unpriced).toEqual(['F11_003']);
});
test('local names find the right food', () => {
  expect(top('garri')).toBe('Garri, dry'); expect(top('titus')).toMatch(/^Titus/); expect(top('ugu')).toBe('Ugu leaves');
  expect(top('dodo')).toMatch(/dodo/); expect(top('beans')).toMatch(/beans/i); expect(top('eggs')).toMatch(/^Egg/);
  expect(top('boiled rice')).toBe('White rice, boiled'); expect(top('indomie')).toMatch(/noodles/i); expect(top('egusi')).toMatch(/Egusi/);
  expect(searchFoods(S, 'zzzz')).toEqual([]); expect(searchFoods(S, '')).toEqual([]);
});
test('allergies', () => {
  const hit = (id: string, a: any) => allergyHit(FOODS.get(id)!, { allergies: [a], otherAllergy: '' });
  expect(hit('F06_010', 'groundnut')).toBe('groundnut'); expect(hit('F11_003', 'groundnut')).toBe('groundnut');
  expect(hit('F08_001', 'egg')).toBe('egg'); expect(hit('F04_074', 'egg')).toBeNull();
  expect(hit('F09_003', 'fish')).toBe('fish'); expect(hit('F09_057', 'shellfish')).toBe('shellfish');
  expect(hit('F10_002', 'milk')).toBe('milk'); expect(hit('F06_006', 'milk')).toBeNull();
  expect(hit('F01_077', 'wheat')).toBe('wheat');
  expect(allergyHit(FOODS.get('F04_017')!, { allergies: [], otherAllergy: 'okra' })).toBe('okra');
});
test('every bundled food has a source and sane values', () => {
  expect(new Set(LIST.map((f) => f.i)).size).toBe(LIST.length);
  for (const f of LIST) {
    expect(f.i).toMatch(/^[FU]\d/);
    for (const v of [f.k, f.p, f.f, f.c]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); }
    expect(f.k).toBeLessThanOrEqual(905); expect(f.p + f.f + f.c).toBeLessThanOrEqual(106);
    if (f.r) expect(FOODS.has(f.r)).toBe(true);
  }
});
test('numbers and dates', () => {
  expect(parseNum('1,500')).toBe(1500); expect(parseNum('72,5')).toBe(72.5); expect(parseNum('abc')).toBeNaN(); expect(parseNum('')).toBeNaN(); expect(parseNum('-5')).toBeNaN();
  expect(money(12500.4, '₦')).toBe('₦12,500'); expect(money(-900, '₦')).toBe('-₦900');
  expect(dayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31'); expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(weekStart('2027-01-03')).toBe('2026-12-28'); expect(weekStart('2026-12-28')).toBe('2026-12-28');
});
