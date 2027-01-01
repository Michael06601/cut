import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { allergyHit, nameOf, searchFoods } from '../core/food';
import { Food, Slot, SLOTS } from '../core/types';
import { dayKey, dayLabel, whole } from '../core/units';
import { useLive } from '../data/db';
import { copyMeal, favs, getFoods, getProfile, getSearch, pastMeals, recentFoods, recipes, undoLog } from '../data/store';
import { Btn, Card, Chip, Chips, Dim, Field, H2, Icon, Page, T, Warn } from '../ui/kit';
import { picker, Routes, SLOT_NAME, useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';
import { STATE_LABEL } from './Food';

const BADGE = { r: 'RAW', c: 'COOKED', s: 'READY' };
export const StateBadge = ({ f }: { f: Pick<Food, 's'> }) => {
  const col = { r: C.leaf, c: C.mango, s: C.sky }[f.s];
  return <View style={{ borderWidth: 1.5, borderColor: col, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}><T style={{ color: col, fontSize: 12, lineHeight: 16, fontWeight: '800' }}>{BADGE[f.s]}</T></View>;
};
export function FoodRow({ f, sub, onPress }: { f: Food; sub?: string; onPress: () => void }) {
  const hit = allergyHit(f, getProfile()!);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${nameOf(f)}, ${STATE_LABEL[f.s]}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingVertical: 8, paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <T n={2} style={{ fontWeight: '600' }}>{nameOf(f)}</T>
        <Dim n={1}>{sub ?? `${Math.round(f.k)} kcal, ${+f.p.toFixed(1)} g protein per 100 g`}</Dim>
        {hit ? <Dim style={{ color: C.red }}>You listed an allergy: {hit}</Dim> : null}
      </View>
      <StateBadge f={f} />
    </Pressable>
  );
}

type Tab = 'recent' | 'favs' | 'mine';
function Finder({ onPick, head }: { onPick: (f: Food) => void; head?: React.ReactNode }) {
  const nav = useNav();
  const [q, setQ] = useState(''), [tab, setTab] = useState<Tab>('recent');
  const recent = useLive(recentFoods), fav = useLive(favs), dishes = useLive(recipes);
  const foods = getFoods();
  const uses = useMemo(() => new Map(recent.map((r) => [r.food_id, Math.min(20, 6 + r.n)])), [recent.length]);
  const found = q.trim().length > 1 ? searchFoods(getSearch(), q, (id) => uses.get(id) ?? 0) : null;
  const mine = [...foods.values()].filter((f) => f.i[0] === 'C').concat(dishes.flatMap((d) => foods.get(d.id) ?? []));
  const lists: Record<Tab, Food[]> = { recent: recent.flatMap((r) => foods.get(r.food_id) ?? []), favs: fav.flatMap((i) => foods.get(i) ?? []), mine };
  const empty: Record<Tab, string> = { recent: 'Foods you log will show here, so the next time takes two taps.', favs: 'Tap the star on a food to keep it here.', mine: 'Foods and recipes you add yourself show here.' };
  const list = found ?? lists[tab];
  return (
    <FlatList data={list} keyExtractor={(f) => f.i} keyboardShouldPersistTaps="handled" initialNumToRender={12} contentContainerStyle={{ paddingBottom: 30 }}
      renderItem={({ item }) => <FoodRow f={item} onPress={() => onPick(item)} sub={!found && tab === 'recent' ? `Last time: ${Math.round(recent.find((r) => r.food_id === item.i)?.grams ?? 0)} g` : undefined} />}
      ListHeaderComponent={<View style={{ padding: 16, paddingTop: 4, gap: 12 }}>
        <Field autoFocus value={q} onChangeText={setQ} placeholder="Search: rice, beans, titus, ugu" returnKeyType="search" autoCorrect={false} />
        {!found && head}
        {!found && <Chips><Chip label="Recent" on={tab === 'recent'} onPress={() => setTab('recent')} /><Chip label="Favourites" on={tab === 'favs'} onPress={() => setTab('favs')} /><Chip label="Mine" on={tab === 'mine'} onPress={() => setTab('mine')} /></Chips>}
      </View>}
      ListEmptyComponent={<View style={{ paddingHorizontal: 16 }}><Dim>{found ? 'No match. Try another word, or add the food from its label.' : empty[tab]}</Dim></View>}
      ListFooterComponent={<View style={{ padding: 16 }}><Btn kind="soft" icon="plus" label="Add a food from its label" onPress={() => nav.navigate('CustomFood', {})} /></View>} />
  );
}

export function AddFood() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'AddFood'>>();
  const { day, slot } = params;
  return (
    <Page scroll={false} title={`Add to ${SLOT_NAME[slot].toLowerCase()}`} onBack={() => nav.goBack()}>
      <Finder onPick={(f) => nav.navigate('LogFood', { foodId: f.i, day, slot })} head={<View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn kind="soft" icon="copy" label="Copy a meal" style={{ flex: 1 }} onPress={() => nav.navigate('Copy', { day, slot })} />
        <Btn kind="soft" label="Calories only" style={{ flex: 1 }} onPress={() => nav.navigate('Quick', { day, slot })} />
      </View>} />
    </Page>
  );
}
export function PickFood() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'PickFood'>>();
  return <Page scroll={false} title={params.title} onBack={() => nav.goBack()}><Finder onPick={(f) => { nav.goBack(); picker.done?.(f.i); }} /></Page>;
}

export function CopyMeal() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'Copy'>>();
  const [slot, setSlot] = useState<Slot>(params.slot);
  const past = useLive(() => pastMeals(dayKey())).filter((m) => !(m.day === params.day && m.slot === slot));
  const sorted = [...past.filter((m) => m.slot === slot), ...past.filter((m) => m.slot !== slot)];
  return (
    <Page title="Copy a meal" onBack={() => nav.goBack()}>
      <Chips>{SLOTS.map((s) => <Chip key={s} label={SLOT_NAME[s]} on={s === slot} onPress={() => setSlot(s)} />)}</Chips>
      {!sorted.length && <Warn>Nothing to copy yet. Meals from the last 30 days will show here.</Warn>}
      {sorted.map((m) => (
        <Card key={m.day + m.slot} onPress={() => { const at = copyMeal(m, params.day, slot); toast(`Meal copied to ${SLOT_NAME[slot].toLowerCase()}.`, () => undoLog(at)); nav.popTo('Tabs'); }} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}><H2 style={{ fontSize: 17 }}>{dayLabel(m.day)}, {SLOT_NAME[m.slot].toLowerCase()}</H2><Dim n={2}>{m.names}</Dim><T>{whole(m.k)} kcal</T></View>
          <Icon name="copy" color={C.mango} />
        </Card>
      ))}
    </Page>
  );
}
