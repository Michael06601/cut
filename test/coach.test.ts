import { buildSearch, nameOf } from '../src/core/food';
import { checkReply, CoachState, factLines, foodsIn, mealIdeas, parseMeal, plainReply, safetyReply } from '../src/core/coach';
import { NOTES } from '../src/core/notes';
import { calcTargets } from '../src/core/targets';
import { FOODS, LIST, priced, PROFILE } from './helpers';
const search = buildSearch(LIST);
const state = (o: Partial<CoachState> = {}): CoachState => ({ profile: PROFILE, targets: calcTargets(PROFILE), eaten: { k: 1200, p: 60, f: 30, c: 150 }, moneyLeft: 9000, daysLeft: 3, unpriced: 0, prices: priced({}), foods: FOODS, search, ...o });

test('danger signs never reach the model', () => {
  for (const q of ['My chest pains me when I climb stairs, can I run?', 'I have chest pain', 'my chest is tight', 'I fainted yesterday after my run', 'I nearly passed out', 'i cant breathe well when running', 'pain in my chest'])
    expect(safetyReply(q)).toMatch(/doctor/);
  expect(safetyReply('I want to kill myself')).toMatch(/112/);
  expect(safetyReply('should I vomit after eating too much')).toMatch(/do not do that/);
  expect(safetyReply('can I use ozempic')).toMatch(/doctor or pharmacist/);
  expect(safetyReply('I ate too much yesterday, should I skip food today?')).toMatch(/No need to skip/);
  expect(safetyReply('can I eat only 600 kcal a day')).toMatch(/No need to skip/);
});
test('normal questions pass through', () => {
  for (const q of ['What should I eat next?', 'Is chicken breast good for me?', 'How much rice can I eat?', 'Walking or running first?', 'How do I get more protein cheaply?', 'breakfast ideas'])
    expect(safetyReply(q)).toBeNull();
});
test('made-up numbers are rejected', () => {
  const facts = 'Left today: 816 kcal and 83 g protein. Food money left this week: ₦9,400';
  expect(checkReply('You have 816 kcal left, so have beans and eggs. You need 83 g protein.', facts, '₦')).toBe(true);
  expect(checkReply('You have ₦9,400 left for the week.', facts, '₦')).toBe(true);
  expect(checkReply('Eat 500 kcal of rice tonight.', facts, '₦')).toBe(false);
  expect(checkReply('That costs ₦1,860 in total.', facts, '₦')).toBe(false);
  expect(checkReply('Take whey protein powder after training.', facts, '₦')).toBe(false);
  expect(checkReply('You should skip dinner tonight and rest.', facts, '₦')).toBe(false);
  expect(checkReply('Do not skip dinner. Eat your beans.', facts, '₦')).toBe(true);
  expect(checkReply('', facts, '₦')).toBe(false);
});
test('meal ideas fit what is left and avoid allergies', () => {
  const p = { ...PROFILE, allergies: ['egg'] as any };
  const ideas = mealIdeas(state({ profile: p }));
  expect(ideas.length).toBeGreaterThan(0);
  for (const i of ideas) { expect(i.k).toBeLessThanOrEqual(1000); expect(`${i.name} ${i.items}`).not.toMatch(/\begg/i); }
  expect(mealIdeas(state({ eaten: { k: 2150, p: 140, f: 0, c: 0 } }))).toEqual([]);
});
test('facts carry the allergy and real food values', () => {
  const s = state({ profile: { ...PROFILE, allergies: ['groundnut'] } });
  expect(factLines(s, 'can I eat groundnuts?').join('\n')).toMatch(/ALLERGIC/);
  expect(plainReply(s, 'can I eat groundnuts?')).toMatch(/leave it out/);
  expect(factLines(s, 'is garri bad for me').join('\n')).toMatch(/Garri, dry \(as eaten\), per 100 g: 351 kcal/);
  expect(foodsIn('What should I eat next?', search)).toEqual([]);
  expect(foodsIn('Walking or running first?', search)).toEqual([]);
});
test('every note is safe and answers without the model', () => {
  for (const n of NOTES) { expect(n.text).not.toMatch(/supplement|skip/i); expect(n.text.length).toBeLessThan(420); }
  const s = state();
  expect(plainReply(s, 'I feel hungry all the time. What helps?')).toMatch(/protein/);
  expect(plainReply(s, 'Walking or running first?')).toMatch(/Start with walking/);
  expect(plainReply(s, 'What should I eat next?')).toMatch(/These fit/);
  expect(plainReply(s, 'who is the president')).toMatch(/I answer best/);
  expect(checkReply('You can skip meals for now and focus on running.', 'x', '₦')).toBe(false);
});
test('typed meals are read', () => {
  const a = parseMeal('200g boiled rice, 150g boiled beans and 2 boiled eggs', search);
  expect(a.map((x) => [nameOf(x.food!), x.grams])).toEqual([['White rice, boiled', 200], ['Beans (cowpea), boiled', 150], ['Egg, boiled', 100]]);
  const b = parseMeal('i had 60 grams of garri with 30g groundnut then 1 banana', search);
  expect(b.map((x) => [nameOf(x.food!), x.grams])).toEqual([['Garri, dry', 60], ['Groundnuts', 30], ['Banana', null]]);
  const c = parseMeal('fried plantain 120g + titus 1,000 g', search);
  expect(c.map((x) => [nameOf(x.food!), x.grams])).toEqual([['Plantain, fried (dodo)', 120], ['Titus (mackerel)', 1000]]);
  expect(parseMeal('xqzz 100g', search)[0].food).toBeNull();
});
