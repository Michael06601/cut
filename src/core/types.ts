/** r = raw or dry, c = cooked, s = ready to eat / as sold. */
export type FoodState = 'r' | 'c' | 's';

/**
 * All nutrition values are per 100 g of the edible part.
 * Short keys keep the bundled file small.
 */
export type Food = {
  i: string; // id. F = FAO, U = USDA, C = custom, R = recipe
  n: string; // name in the source table
  d?: string; // everyday name
  a?: string; // extra search words
  g: number; // food group, see GROUPS
  s: FoodState;
  k: number; // kcal
  p: number; // protein g
  f: number; // fat g
  c: number; // carbohydrate g, without fibre
  b?: number; // fibre g
  e?: number; // edible share of the weight as bought (0-1)
  r?: string; // id of the raw food a cooked entry was calculated from
  y?: number; // cooked weight / raw weight
  t?: 1; // common local food, listed first in search
};

export type Macros = { k: number; p: number; f: number; c: number };
export type Sex = 'male' | 'female';
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type Profile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  goalKg: number;
  activity: ActivityId;
  fitness: 'new' | 'some' | 'regular';
  injuries: string;
  conditions: ConditionId[];
  otherCondition: string;
  allergies: AllergyId[];
  otherAllergy: string;
  workoutDays: number;
  weeklyBudget: number;
  currency: string;
  equipment: EquipmentId[];
  likes: string;
  dislikes: string;
  easyToBuy: string;
  bloodGroup: string;
  units: 'metric' | 'imperial';
};

export type ActivityId = 'sitting' | 'light' | 'moderate' | 'high';
export const ACTIVITY: Record<ActivityId, { x: number; label: string; hint: string }> = {
  sitting: { x: 1.2, label: 'Mostly sitting', hint: 'Desk or driving, little exercise' },
  light: { x: 1.375, label: 'Lightly active', hint: 'Some walking, or exercise 1-3 days a week' },
  moderate: { x: 1.55, label: 'Active', hint: 'On your feet a lot, or exercise 3-5 days a week' },
  high: { x: 1.725, label: 'Very active', hint: 'Physical job, or hard exercise 6-7 days a week' },
};

export type ConditionId =
  | 'heart' | 'chestpain' | 'fainting' | 'bp' | 'diabetes' | 'kidney' | 'pregnant' | 'eating' | 'asthma';
export const CONDITIONS: { id: ConditionId; label: string }[] = [
  { id: 'heart', label: 'Heart condition' },
  { id: 'chestpain', label: 'Chest pain' },
  { id: 'fainting', label: 'Fainting or dizziness' },
  { id: 'bp', label: 'High blood pressure' },
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'kidney', label: 'Kidney disease' },
  { id: 'asthma', label: 'Asthma' },
  { id: 'pregnant', label: 'Pregnant or breastfeeding' },
  { id: 'eating', label: 'Eating disorder, now or before' },
];

export type AllergyId = 'egg' | 'milk' | 'fish' | 'shellfish' | 'groundnut' | 'nuts' | 'soya' | 'wheat' | 'sesame';
export const ALLERGIES: { id: AllergyId; label: string }[] = [
  { id: 'egg', label: 'Eggs' },
  { id: 'milk', label: 'Milk' },
  { id: 'fish', label: 'Fish' },
  { id: 'shellfish', label: 'Crayfish and shellfish' },
  { id: 'groundnut', label: 'Groundnut' },
  { id: 'nuts', label: 'Other nuts' },
  { id: 'soya', label: 'Soya' },
  { id: 'wheat', label: 'Wheat' },
  { id: 'sesame', label: 'Sesame' },
];

export type EquipmentId = 'stove' | 'kettle' | 'microwave' | 'blender' | 'fridge' | 'oven';
export const EQUIPMENT: { id: EquipmentId; label: string }[] = [
  { id: 'stove', label: 'Stove or burner' },
  { id: 'kettle', label: 'Kettle' },
  { id: 'microwave', label: 'Microwave' },
  { id: 'blender', label: 'Blender' },
  { id: 'fridge', label: 'Fridge' },
  { id: 'oven', label: 'Oven or air fryer' },
];

export const GROUPS = ['', 'Grains', 'Roots and tubers', 'Beans', 'Vegetables', 'Fruit', 'Nuts and seeds', 'Meat', 'Eggs',
  'Fish', 'Milk and dairy', 'Fats and oils', 'Drinks', 'Other', 'Soups and sauces', 'My foods', 'My recipes'];
