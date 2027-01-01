import { makePlan, mealAllergy, Plan } from '../src/core/planner';
import { oddWeight, overTarget, planIndex, weekDays, weightChart } from '../src/core/progress';
import { money } from '../src/core/units';
import { FOODS, PROFILE } from './helpers';

const plan = { created: '', start: '2027-01-29', days: Array(7).fill({ meals: [] }) } as Plan;
test('finds today in the plan, across a month end', () => {
  expect(planIndex(plan, '2027-01-29')).toBe(0); expect(planIndex(plan, '2027-02-02')).toBe(4); expect(planIndex(plan, '2027-02-04')).toBe(6);
  expect(planIndex(plan, '2027-01-28')).toBeNull(); expect(planIndex(plan, '2027-02-05')).toBeNull(); expect(planIndex(null, '2027-02-05')).toBeNull();
});
test('a week runs from Monday to Sunday', () => {
  expect(weekDays('2027-01-03')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
});
test('weight chart spaces points by date and shows the goal when it is near', () => {
  const list = [{ day: '2027-01-01', kg: 100 }, { day: '2027-01-08', kg: 98 }, { day: '2027-01-29', kg: 95 }], c = weightChart(list, 90, 296, 116, 8);
  expect(c.points[0]).toEqual({ x: 8, y: 8 }); expect(c.points[1].x).toBeCloseTo(78); expect(c.points[2]).toEqual({ x: 288, y: 58 }); expect(c.goalY).toBe(108);
  const far = weightChart(list, 80, 296, 116, 8); expect(far.goalY).toBeNull(); expect(far.points[2].y).toBe(108);
});
test('weight chart copes with one point, and with no change', () => {
  const one = weightChart([{ day: '2027-01-01', kg: 80 }], 80, 300, 100, 8);
  expect([...one.points.flatMap((p) => [p.x, p.y]), one.goalY].every(Number.isFinite)).toBe(true);
});
test('flags a weight that is probably mistyped', () => {
  expect(oddWeight(89, 98)).toBe(true); expect(oddWeight(97.2, 98)).toBe(false); expect(oddWeight(980, 98)).toBe(true);
});
test('a few calories over the target is not over', () => {
  expect(overTarget(2181, 2170)).toBe(false); expect(overTarget(2300, 2170)).toBe(true); expect(overTarget(0, 2170)).toBe(false);
});
test('naira are whole and other money keeps its cents', () => {
  expect(money(95.39, '₦')).toBe('₦95'); expect(money(61.4, '₦')).toBe('₦61'); expect(money(4.5, '$')).toBe('$4.50'); expect(money(12, '$')).toBe('$12'); expect(money(1250.6, '$')).toBe('$1,251');
});
test('a saved plan is checked against an allergy added later', () => {
  const eggs = makePlan(PROFILE, { kcal: 1900, protein: 140, dailyBudget: 0 }, 7, '2027-01-01', new Map(), FOODS, 3)!.days.flatMap((d) => d.meals).filter((m) => m.items.some((i) => FOODS.get(i.id)!.d === 'Egg'));
  expect(eggs.length).toBeGreaterThan(0);
  expect(eggs.every((m) => mealAllergy(m, PROFILE, FOODS) === null)).toBe(true);
  expect(eggs.every((m) => mealAllergy(m, { ...PROFILE, allergies: ['egg'] }, FOODS))).toBe(true);
});
