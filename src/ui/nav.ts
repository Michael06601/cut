import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Slot } from '../core/types';

export type Routes = {
  Tabs: undefined;
  AddFood: { day: string; slot: Slot };
  PickFood: { title: string };
  LogFood: { foodId: string; day: string; slot: Slot; entryId?: number };
  Quick: { day: string; slot: Slot };
  Copy: { day: string; slot: Slot };
  CustomFood: { id?: string };
  Recipes: undefined;
  Recipe: { id?: string };
  Prices: undefined;
  Price: { foodId: string };
  Shopping: undefined;
  EditProfile: undefined;
  Backup: undefined;
  Sources: undefined;
};
export const useNav = () => useNavigation<NativeStackNavigationProp<Routes>>();

/** Hands a picked food back to the screen that asked for it. */
export const picker: { done: ((id: string) => void) | null } = { done: null };
export const slotNow = (): Slot => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 22 ? 'dinner' : 'snack'; };
export const SLOT_NAME: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' };
