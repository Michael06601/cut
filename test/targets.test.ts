import { bmi, calcTargets, goalProblem, lowestGoalKg, restingKcal } from '../src/core/targets';
import { showWeight } from '../src/core/units';
import { PROFILE } from './helpers';
const kg = (n: number) => showWeight(n, 'metric');

test('Mifflin-St Jeor, worked by hand', () => {
  // 10*100 + 6.25*178 - 5*30 + 5 = 1000 + 1112.5 - 150 + 5
  expect(restingKcal('male', 100, 178, 30)).toBe(1967.5);
  // 10*70 + 6.25*165 - 5*40 - 161 = 700 + 1031.25 - 200 - 161
  expect(restingKcal('female', 70, 165, 40)).toBe(1370.25);
});
test('target is 20% below maintenance', () => {
  const t = calcTargets(PROFILE);
  expect(t.maintenance).toBe(2705); // 1967.5 * 1.375 = 2705.3
  expect(t.kcal).toBe(2160); // 2164.25 rounded to 10
  expect(t.protein).toBe(144); // 1.8 * 80
  expect(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal)).toBeLessThan(6);
  expect(t.weeklyLossKg).toBeCloseTo((2705.3125 - 2160) * 7 / 7700, 5);
});
test('never under the floor', () => {
  const w = calcTargets({ ...PROFILE, sex: 'female', weightKg: 60, goalKg: 52, heightCm: 155, age: 55, activity: 'sitting' });
  expect(w.kcal).toBe(1200);
  const m = calcTargets({ ...PROFILE, weightKg: 65, goalKg: 60, heightCm: 165, age: 65, activity: 'sitting' });
  expect(m.kcal).toBe(1500);
  for (const sex of ['male', 'female'] as const) for (let k = 45; k < 200; k += 7) for (const age of [18, 40, 80]) for (const o of [undefined, 900, 1400])
    expect(calcTargets({ ...PROFILE, sex, weightKg: k, goalKg: k - 1, age }, o).kcal).toBeGreaterThanOrEqual(sex === 'male' ? 1500 : 1200);
});
test('never faster than 1% a week', () => {
  for (let k = 45; k < 200; k += 5) for (const activity of ['sitting', 'high'] as const)
    expect(calcTargets({ ...PROFILE, weightKg: k, goalKg: k - 1, activity }).weeklyLossPct).toBeLessThan(1.02);
});
test('no deficit under 18 or when pregnant', () => {
  expect(calcTargets({ ...PROFILE, age: 16 }).weeklyLossKg).toBeLessThan(0.01);
  const p = calcTargets({ ...PROFILE, sex: 'female', conditions: ['pregnant'] });
  expect(p.weeklyLossKg).toBeLessThan(0.01);
  expect(p.seeDoctor).toBe(true);
});
test('doctor advice', () => {
  expect(calcTargets({ ...PROFILE, conditions: ['heart'] }).seeDoctor).toBe(true);
  expect(calcTargets({ ...PROFILE, conditions: ['chestpain'] }).seeDoctor).toBe(true);
  expect(calcTargets(PROFILE).seeDoctor).toBe(false);
});
test('goal never under BMI 18.5', () => {
  for (let cm = 140; cm <= 210; cm++) {
    const low = lowestGoalKg(cm);
    expect(bmi(low, cm)).toBeGreaterThanOrEqual(18.5);
    expect(goalProblem(low, 150, cm, kg)).toBeNull();
    expect(goalProblem(low - 0.1, 150, cm, kg)).not.toBeNull();
  }
  expect(goalProblem(101, 100, 178, kg)).toMatch(/above/);
});
test('blood group changes nothing', () => {
  expect(calcTargets({ ...PROFILE, bloodGroup: 'O' })).toEqual(calcTargets(PROFILE));
});
