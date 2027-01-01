import { ACTIVITY, ConditionId, Profile, Sex } from './types';

export const KCAL_PER_KG_FAT = 7700;
export const MIN_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
export const MIN_BMI = 18.5;
export const DEFICIT = 0.2;
const PROTEIN_PER_KG = 1.8;

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
/** Rounded up to 0.1 kg so the result never sits below the limit. */
export const lowestGoalKg = (cm: number) => Math.ceil(MIN_BMI * (cm / 100) ** 2 * 10) / 10;

/** Mifflin-St Jeor resting energy. */
export function restingKcal(sex: Sex, kg: number, cm: number, age: number) {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
}

export type Targets = {
  resting: number;
  maintenance: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  weeklyLossKg: number;
  weeklyLossPct: number;
  notes: string[];
  seeDoctor: boolean;
  deficitAllowed: boolean;
};

const DOCTOR: ConditionId[] = ['heart', 'chestpain', 'fainting', 'bp', 'diabetes', 'kidney', 'pregnant', 'eating'];
export const needsDoctor = (p: Pick<Profile, 'conditions' | 'otherCondition'>) =>
  p.conditions.some((c) => DOCTOR.includes(c)) || p.otherCondition.trim() !== '';

/**
 * Daily targets. `maintenanceOverride` replaces the formula once the app has
 * measured the real figure from logs.
 */
export function calcTargets(p: Profile, maintenanceOverride?: number): Targets {
  const notes: string[] = [];
  const resting = restingKcal(p.sex, p.weightKg, p.heightCm, p.age);
  const maintenance = maintenanceOverride ?? resting * ACTIVITY[p.activity].x;
  const deficitAllowed = p.age >= 18 && !p.conditions.includes('pregnant') && p.goalKg < p.weightKg;

  let deficit = deficitAllowed ? maintenance * DEFICIT : 0;
  if (p.age < 18) notes.push('Under 18, this app does not set a calorie deficit. Talk to a doctor about losing weight safely.');
  else if (p.conditions.includes('pregnant')) notes.push('No calorie deficit while pregnant or breastfeeding. Ask your doctor or midwife what is right for you.');

  const maxDeficit = (0.01 * p.weightKg * KCAL_PER_KG_FAT) / 7;
  if (deficit > maxDeficit) {
    deficit = maxDeficit;
    notes.push('The gap was made smaller so you lose no more than 1% of your weight a week.');
  }
  let kcal = maintenance - deficit;
  const floor = MIN_KCAL[p.sex];
  if (kcal < floor) {
    kcal = floor;
    notes.push(`Your target is held at ${floor.toLocaleString('en')} kcal, the lowest this app will set.`);
  }
  kcal = Math.max(floor, Math.round(kcal / 10) * 10);

  // Protein first, then fat at 28% of energy (never under 0.6 g per kg of goal weight), then carbohydrate.
  let protein = Math.round(PROTEIN_PER_KG * p.goalKg);
  if (p.conditions.includes('kidney')) notes.push('High protein may not suit kidney disease. Ask your doctor before you follow the protein target.');
  const maxProtein = Math.floor((kcal * 0.4) / 4);
  if (protein > maxProtein) {
    protein = maxProtein;
    notes.push('Protein is capped at 40% of your calories.');
  }
  const fat = Math.round(Math.max((kcal * 0.28) / 9, 0.6 * p.goalKg));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

  const weeklyLossKg = Math.max(0, ((maintenance - kcal) * 7) / KCAL_PER_KG_FAT);
  const weeklyLossPct = (weeklyLossKg / p.weightKg) * 100;
  if (deficitAllowed && Math.round(weeklyLossPct * 10) < 5) {
    notes.push('This is slower than the usual 0.5% a week. The app will not cut deeper to force it.');
  }
  return {
    resting: Math.round(resting), maintenance: Math.round(maintenance), kcal, protein, fat, carbs,
    weeklyLossKg, weeklyLossPct, notes, seeDoctor: needsDoctor(p), deficitAllowed,
  };
}

/** Returns a message when the goal cannot be accepted, otherwise null. */
export function goalProblem(goalKg: number, weightKg: number, heightCm: number, show: (kg: number) => string): string | null {
  if (!(goalKg > 0)) return 'Enter a goal weight.';
  const low = lowestGoalKg(heightCm);
  if (goalKg < low) return `That is below a healthy weight for your height. The lowest goal you can set is ${show(low)}.`;
  if (goalKg > weightKg) return 'Your goal is above your current weight. This app is for losing fat.';
  return null;
}
