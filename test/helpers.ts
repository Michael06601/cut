import foods from '../src/data/foods.json';
import { indexFoods, Price, Prices } from '../src/core/food';
import { Food, Profile } from '../src/core/types';
export const LIST = foods as Food[];
export const FOODS = indexFoods(LIST);
export const PROFILE: Profile = {
  sex: 'male', age: 30, heightCm: 178, weightKg: 100, goalKg: 80, activity: 'light', fitness: 'new', injuries: '',
  conditions: [], otherCondition: '', allergies: [], otherAllergy: '', workoutDays: 3, weeklyBudget: 25000, currency: '₦',
  equipment: ['stove'], likes: '', dislikes: '', easyToBuy: '', bloodGroup: 'A', units: 'metric',
};
export const priced = (o: Record<string, [number, number]>): Prices =>
  new Map(Object.entries(o).map(([food_id, [amount, grams]]) => [food_id, { food_id, amount, grams, label: '', updated: '' } as Price]));
