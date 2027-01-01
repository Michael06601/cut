import { EquipmentId, Slot } from './types';

/** P scales to reach protein, E scales to reach calories, X stays as written. */
export type Role = 'P' | 'E' | 'X';
export type MealItem = { id: string; g: number; role: Role };
export type Meal = { id: string; name: string; slots: Slot[]; items: MealItem[]; needs: EquipmentId[][]; how: string };

const RICE = 'F01_037', OATS = 'F01_101', BREAD = 'F01_045', PASTA = 'F01_052', NOODLES = 'F01_077', GARRI = 'F02_039',
  YAM = 'F02_019', UNRIPE = 'F02_045', RIPE = 'F02_042', SWEETPOT = 'F02_022', POTATO = 'F02_009',
  BEANS = 'F03_027', LENTIL = 'F03_030', SOYA = 'F03_008', EGG = 'F08_001', TITUS = 'F09_003', KOTE = 'F09_049',
  SARDINE = 'F09_037', TINMACK = 'F09_109', CHICKEN = 'F07_003', BREAST = 'F07_033', BEEF = 'F07_009', CATFISH = 'F09_060',
  TILAPIA = 'F09_041', CRAYFISH = 'F09_057', EVAP = 'F10_016', POWDER = 'F10_002', NUT = 'F06_010', OIL = 'F11_003',
  PALM = 'F11_004', TOMATO = 'F04_021', PEPPER = 'F04_047', ONION = 'F04_018', UGU = 'F04_053', GREENS = 'F04_023',
  CABBAGE = 'F04_005', CARROT = 'F04_006', OKRA = 'F04_017', EWEDU = 'F04_038', EGUSI = 'F06_013', BANANA = 'F05_028',
  ORANGE = 'F05_016', PAWPAW = 'F05_017', MELON = 'F05_022', CUCUMBER = 'F04_032', GARDENEGG = 'F04_074', PAP = 'F01_100';

/** Edible weight of one large egg, USDA SR Legacy. */
export const EGG_G = 50;
export const EGG_ID = EGG;
const p = (id: string, g: number): MealItem => ({ id, g, role: 'P' });
const e = (id: string, g: number): MealItem => ({ id, g, role: 'E' });
const x = (id: string, g: number): MealItem => ({ id, g, role: 'X' });
const stew = [x(TOMATO, 100), x(PEPPER, 40), x(ONION, 40), x(OIL, 8)];
const STOVE: EquipmentId[][] = [['stove']];
const HOT: EquipmentId[][] = [['stove', 'kettle', 'microwave']];

/** Weights are raw or as bought, for one person. */
export const MEALS: Meal[] = [
  { id: 'oats-egg', name: 'Oats with boiled eggs', slots: ['breakfast'], items: [e(OATS, 60), p(EGG, 100), x(BANANA, 80)], needs: STOVE, how: 'Cook the oats in water. Boil the eggs for 9 minutes. Slice the banana on top.' },
  { id: 'oats-milk', name: 'Oats with milk and banana', slots: ['breakfast'], items: [e(OATS, 60), p(POWDER, 25), x(BANANA, 80)], needs: HOT, how: 'Cook or soak the oats in hot water, then stir in the milk powder and banana.' },
  { id: 'bread-egg', name: 'Bread, eggs and cucumber', slots: ['breakfast', 'dinner'], items: [e(BREAD, 80), p(EGG, 100), x(CUCUMBER, 80), x(OIL, 5)], needs: STOVE, how: 'Fry the eggs in the measured oil, or boil them and leave the oil out.' },
  { id: 'bread-sardine', name: 'Bread with sardine and tomato', slots: ['breakfast', 'dinner', 'lunch'], items: [e(BREAD, 80), p(SARDINE, 60), x(TOMATO, 60), x(ONION, 15)], needs: [], how: 'Drain the oil from the tin. Mash the fish with chopped tomato and onion.' },
  { id: 'yam-egg', name: 'Boiled yam and egg sauce', slots: ['breakfast', 'lunch', 'dinner'], items: [e(YAM, 200), p(EGG, 100), ...stew], needs: STOVE, how: 'Boil the yam. Fry the pepper, tomato and onion in the oil, then stir in the eggs.' },
  { id: 'potato-egg', name: 'Sweet potato and egg sauce', slots: ['breakfast', 'dinner'], items: [e(SWEETPOT, 220), p(EGG, 100), ...stew], needs: STOVE, how: 'Boil the potato in its skin. Make a quick tomato sauce and stir in the eggs.' },
  { id: 'akamu-beans', name: 'Pap with beans', slots: ['breakfast'], items: [e(PAP, 300), p(BEANS, 70), x(ONION, 30), x(PALM, 7)], needs: STOVE, how: 'Cook the beans soft with onion and the palm oil. The pap weight is cooked, without sugar.' },
  { id: 'beans-plantain', name: 'Beans and plantain', slots: ['lunch', 'dinner'], items: [p(BEANS, 90), e(RIPE, 100), x(ONION, 40), x(PEPPER, 30), x(PALM, 8)], needs: STOVE, how: 'Cook the beans with onion and pepper. Boil or roast the plantain rather than frying it.' },
  { id: 'rice-beans-egg', name: 'Rice and beans with egg', slots: ['lunch', 'dinner'], items: [e(RICE, 60), p(BEANS, 60), p(EGG, 50), ...stew], needs: STOVE, how: 'Start the beans first and add the rice halfway. Serve with stew and a boiled egg.' },
  { id: 'rice-fish', name: 'Rice, titus stew and cabbage', slots: ['lunch', 'dinner'], items: [e(RICE, 75), p(TITUS, 120), x(CABBAGE, 100), ...stew], needs: STOVE, how: 'Simmer the fish in the stew for 10 minutes. Steam or shred the cabbage.' },
  { id: 'rice-chicken', name: 'Rice, chicken stew and cabbage', slots: ['lunch', 'dinner'], items: [e(RICE, 75), p(CHICKEN, 130), x(CABBAGE, 100), ...stew], needs: STOVE, how: 'Take the skin off the chicken. Boil it, then finish it in the stew.' },
  { id: 'rice-lentil', name: 'Rice and lentils with carrot', slots: ['lunch', 'dinner'], items: [e(RICE, 55), p(LENTIL, 80), x(CARROT, 60), ...stew], needs: STOVE, how: 'Cook the lentils for 25 minutes in the stew. Serve over the rice.' },
  { id: 'eba-ugu', name: 'Eba with ugu and fish', slots: ['lunch', 'dinner'], items: [e(GARRI, 80), p(TITUS, 110), x(UGU, 120), x(PALM, 10), x(CRAYFISH, 5), x(PEPPER, 30), x(ONION, 30)], needs: STOVE, how: 'Weigh the garri dry, then add hot water. Cook the ugu for only a few minutes.' },
  { id: 'eba-okra', name: 'Eba with okra and fish', slots: ['lunch', 'dinner'], items: [e(GARRI, 80), p(KOTE, 120), x(OKRA, 120), x(PALM, 8), x(CRAYFISH, 5), x(PEPPER, 30)], needs: STOVE, how: 'Weigh the garri dry, then add hot water. Chop the okra and cook it for 5 minutes.' },
  { id: 'eba-egusi', name: 'Eba with egusi and beef', slots: ['lunch', 'dinner'], items: [e(GARRI, 70), p(BEEF, 100), x(EGUSI, 20), x(GREENS, 120), x(PALM, 7), x(PEPPER, 30)], needs: STOVE, how: 'Egusi and palm oil carry most of the calories here, so weigh both.' },
  { id: 'plantain-greens', name: 'Unripe plantain, greens and fish', slots: ['lunch', 'dinner'], items: [e(UNRIPE, 180), p(CATFISH, 150), x(GREENS, 120), x(PALM, 8), x(ONION, 30), x(PEPPER, 30)], needs: STOVE, how: 'Cook the plantain and fish in one pot with pepper and onion. Add the greens last.' },
  { id: 'pasta-sardine', name: 'Macaroni with sardine and tomato', slots: ['lunch', 'dinner'], items: [e(PASTA, 75), p(SARDINE, 75), x(TOMATO, 120), x(ONION, 40), x(CARROT, 50)], needs: STOVE, how: 'The drained fish has enough oil. Cook the tomato and onion with it, then mix in the pasta.' },
  { id: 'noodles-egg', name: 'Noodles with eggs and cabbage', slots: ['lunch', 'dinner'], items: [e(NOODLES, 70), p(EGG, 100), x(CABBAGE, 100), x(CARROT, 50)], needs: STOVE, how: 'Use half the flavour sachet. Add the vegetables, then stir in the eggs.' },
  { id: 'potato-fish', name: 'Potatoes, tinned fish and salad', slots: ['lunch', 'dinner'], items: [e(POTATO, 280), p(TINMACK, 100), x(CABBAGE, 80), x(CARROT, 40), x(TOMATO, 60)], needs: STOVE, how: 'Boil the potatoes in their skin. Shred the vegetables and drain the fish.' },
  { id: 'chicken-potato', name: 'Chicken breast, potatoes and greens', slots: ['lunch', 'dinner'], items: [e(POTATO, 280), p(BREAST, 140), x(GREENS, 120), x(OIL, 8), x(ONION, 30)], needs: STOVE, how: 'Season and boil or grill the chicken. Fry the greens in the measured oil.' },
  { id: 'tilapia-yam', name: 'Tilapia pepper soup with yam', slots: ['lunch', 'dinner'], items: [e(YAM, 200), p(TILAPIA, 180), x(ONION, 30), x(PEPPER, 40), x(GREENS, 60)], needs: STOVE, how: 'Boil the yam in the pepper soup and add the fish for the last 10 minutes.' },
  { id: 'ewedu-swallow', name: 'Eba, ewedu and chicken', slots: ['lunch', 'dinner'], items: [e(GARRI, 80), p(CHICKEN, 130), x(EWEDU, 100), x(TOMATO, 80), x(PEPPER, 40), x(PALM, 8)], needs: STOVE, how: 'Weigh the garri dry, then add hot water. Serve with ewedu and a little stew.' },
  { id: 'garri-nut', name: 'Soaked garri with milk and groundnut', slots: ['lunch', 'snack'], items: [e(GARRI, 50), p(POWDER, 25), x(NUT, 20)], needs: [], how: 'Use cold water and no sugar.' },
  { id: 'soya-rice', name: 'Rice with soya beans and greens', slots: ['lunch', 'dinner'], items: [e(RICE, 65), p(SOYA, 60), x(GREENS, 100), x(TOMATO, 100), x(PEPPER, 40), x(ONION, 40)], needs: STOVE, how: 'Soak the soya beans overnight and boil them until fully soft, then add them to the sauce.' },
  { id: 'eggs-snack', name: 'Boiled eggs', slots: ['snack'], items: [p(EGG, 100)], needs: STOVE, how: 'Boil for 9 minutes. Cook extra and keep them for tomorrow.' },
  { id: 'nuts-orange', name: 'Groundnuts and an orange', slots: ['snack'], items: [e(NUT, 25), x(ORANGE, 130)], needs: [], how: 'Weigh the nuts. They are easy to overeat.' },
  { id: 'milk-banana', name: 'Milk and banana', slots: ['snack'], items: [p(EVAP, 80), x(BANANA, 80)], needs: [], how: 'Mix the milk with cold water.' },
  { id: 'fruit-egg', name: 'Pawpaw and boiled eggs', slots: ['snack'], items: [p(EGG, 100), x(PAWPAW, 150)], needs: STOVE, how: 'A filling snack for few calories.' },
  { id: 'watermelon-nut', name: 'Watermelon and groundnuts', slots: ['snack'], items: [e(NUT, 20), x(MELON, 250)], needs: [], how: 'Weigh the melon without its skin.' },
  { id: 'gardenegg-paste', name: 'Garden egg and groundnuts', slots: ['snack'], items: [x(GARDENEGG, 120), e(NUT, 25)], needs: [], how: 'Eat the garden eggs raw with the nuts on the side.' },
];

/** Foods that can stand in for each other in a meal. */
export const PROTEIN_FOODS = [BEANS, LENTIL, SOYA, EGG, TITUS, KOTE, SARDINE, TINMACK, CHICKEN, BREAST, BEEF, CATFISH, TILAPIA];
export const ENERGY_FOODS = [RICE, OATS, BREAD, PASTA, GARRI, YAM, UNRIPE, RIPE, SWEETPOT, POTATO];
/** Every food the planner uses, so prices can be asked for in one list. */
export const PLANNER_FOODS = [...new Set(MEALS.flatMap((m) => m.items.map((i) => i.id)))];
