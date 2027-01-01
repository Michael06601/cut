import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { nameOf } from '../core/food';
import { PLANNER_FOODS } from '../core/meals';
import { applySwap, cheaperSwaps, itemsCost, itemsMacros, makePlan, mealAllergy, PlanDay, shoppingList } from '../core/planner';
import { planIndex } from '../core/progress';
import { addDays, dayKey, dayLabel, money, whole } from '../core/units';
import { getKv, setKv, useLive } from '../data/db';
import { eatenMeals, eatMeal, getFoods, getPlan, getPrices, getProfile, getTargets, newPlan, replacePlanDay, setPlan, undoLog } from '../data/store';
import { Btn, Card, Chip, ChipRow, Dim, H2, Icon, IconBtn, Line, Num, Page, T, Warn } from '../ui/kit';
import { SLOT_NAME, useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';

const cost = (c: { known: number; missing: string[] }, cur: string, total: number) =>
  c.missing.length === 0 ? money(c.known, cur) : c.missing.length === total ? 'No prices yet' : `${money(c.known, cur)} + ${c.missing.length} unpriced`;

export function PlanTab() {
  const nav = useNav(), plan = useLive(getPlan), prices = useLive(getPrices), p = useLive(getProfile)!;
  const [busy, setBusy] = useState(false), [none, setNone] = useState(false), [picked, setPicked] = useState<number | null>(null), eaten = useLive(eatenMeals);
  const foods = getFoods(), t = getTargets(p), today = dayKey();
  const now = planIndex(plan, today), ended = !!plan && now === null, at = Math.min(picked ?? now ?? 0, (plan?.days.length ?? 1) - 1);
  const priced = PLANNER_FOODS.filter((i) => prices.has(i)).length;
  const target = { kcal: t.kcal, protein: t.protein, dailyBudget: p.weeklyBudget / 7 };
  const make = (days: number) => {
    setBusy(true);
    setTimeout(() => {
      const r = makePlan(p, target, days, today, prices, foods, Date.now());
      setNone(!r); if (r) { newPlan(r); setPicked(null); }
      setBusy(false);
    }, 30);
  };
  const reroll = () => {
    const r = makePlan(p, target, 1, today, prices, foods, Date.now());
    if (r && plan) replacePlanDay(at, r.days[0]);
  };
  const again = () => Alert.alert('Make a new plan?', 'It replaces this plan and its shopping list. Food you logged stays.', [{ text: 'Keep this one' }, { text: 'Just today', onPress: () => make(1) }, { text: 'Whole week', onPress: () => make(7) }]);
  const day: PlanDay | undefined = plan?.days[at];
  const items = day?.meals.flatMap((m) => m.items) ?? [], m = itemsMacros(items, foods), c = itemsCost(items, prices, foods);
  const swaps = plan ? cheaperSwaps(plan, p, prices, foods) : [];
  const over = p.weeklyBudget > 0 && c.missing.length === 0 && c.known > target.dailyBudget * 1.03;
  return (
    <Page title="Meal plan" right={plan && !ended ? <IconBtn name="shuffle" label="Make a new plan" color={C.mango} onPress={again} /> : undefined}>
      {ended && <T>This plan has ended. Make a new one when you are ready.</T>}
      {(!plan || ended) && <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn busy={busy} label="Plan my week" style={{ flex: 1.3 }} onPress={() => make(7)} />
        <Btn busy={busy} kind="soft" label="Just today" style={{ flex: 1 }} onPress={() => make(1)} />
      </View>}
      {none && <Warn>No meals fit your allergies, dislikes and cooking equipment. Change them in You, then try again.</Warn>}
      {priced < PLANNER_FOODS.length && <Card onPress={() => nav.navigate('Prices')} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{priced} of {PLANNER_FOODS.length} food prices entered</T><Dim>Add what you pay, and plans will fit your budget.</Dim></View><Icon name="next" color={C.mango} /></Card>}
      {!plan && !none && <Dim>Builds meals from everyday foods to match your {t.kcal.toLocaleString('en')} kcal, {t.protein} g protein{p.weeklyBudget > 0 ? ` and ${money(p.weeklyBudget, p.currency)} a week` : ''}.</Dim>}
      {plan && day && <>
        {plan.days.length > 1 && <ChipRow at={(now ?? 0) / plan.days.length}>{plan.days.map((_, i) => <Chip key={i} label={dayLabel(addDays(plan.start, i))} on={i === at} onPress={() => setPicked(i)} />)}</ChipRow>}
        <Card>
          <View style={{ flexDirection: 'row', gap: 22, flexWrap: 'wrap' }}>
            <View><Num style={{ color: C.mango }}>{Math.round(m.k).toLocaleString('en')}</Num><Dim>kcal</Dim></View>
            <View><Num style={{ color: C.leaf }}>{Math.round(m.p)} g</Num><Dim>protein</Dim></View>
            {c.missing.length < new Set(items.map((i) => i.id)).size && <View><Num style={{ color: over ? C.red : C.text }}>{money(c.known, p.currency)}</Num><Dim>{c.missing.length ? 'priced foods only' : 'for the day'}</Dim></View>}
          </View>
          {c.missing.length === 0 && m.p > 0 && <Dim>{money(c.known / (m.p / 30), p.currency)} for each 30 g of protein</Dim>}
          {over && <Dim style={{ color: C.red }}>Over your {money(target.dailyBudget, p.currency)} a day. Try a swap below or another day.</Dim>}
          {m.p < t.protein * 0.93 && <Dim style={{ color: C.red }}>{Math.round(t.protein - m.p)} g short on protein. Add eggs or beans if you can.</Dim>}
          <Btn kind="soft" icon="shuffle" label="Change this day" onPress={reroll} />
        </Card>
        {day.meals.map((meal, n) => {
          const mm = itemsMacros(meal.items, foods), mc = itemsCost(meal.items, prices, foods), mealDay = addDays(plan.start, at), done = eaten(at, n), hit = mealAllergy(meal, p, foods);
          return (
            <Card key={`${at}-${n}`}>
              <View><Dim>{SLOT_NAME[meal.slot]}</Dim><H2>{meal.name}</H2></View>
              {hit && <Warn>Do not eat this. You listed an allergy: {hit}. Tap “Change this day” for other meals.</Warn>}
              <View style={{ gap: 4 }}>{meal.items.map((i) => { const f = foods.get(i.id)!; return (
                <View key={i.id} style={{ flexDirection: 'row', gap: 10 }}><T style={{ width: 92, fontWeight: '700' }}>{f.d === 'Egg' ? `${i.g / 50} egg${i.g > 50 ? 's' : ''}` : `${i.g} g${f.s === 'r' && f.g !== 5 ? ' raw' : ''}`}</T><T style={{ flex: 1 }}>{nameOf(f)}</T></View>); })}</View>
              <Dim>{meal.how}</Dim><Line />
              <T>{whole(mm.k)} kcal, {Math.round(mm.p)} g protein. {cost(mc, p.currency, new Set(meal.items.map((i) => i.id)).size)}</T>
              <Btn kind="soft" icon={done ? 'check' : 'plus'} disabled={done || !!hit || mealDay > today} label={done ? 'Logged' : mealDay > today ? `Log this on ${dayLabel(mealDay)}` : 'I ate this'}
                onPress={() => { const entry = eatMeal(at, n); toast(`${meal.name} added to ${SLOT_NAME[meal.slot].toLowerCase()}.`, () => undoLog(entry)); }} />
            </Card>
          );
        })}
        {swaps.length > 0 && <Card><H2>Cheaper swaps</H2>{swaps.map((s) => (
          <View key={s.from} style={{ gap: 6 }}><T>{nameOf(foods.get(s.from)!)} → {nameOf(foods.get(s.to)!)}</T><View style={{ flexDirection: 'row', alignItems: 'center' }}><Dim style={{ flex: 1 }}>Saves about {money(s.saves, p.currency)} over this plan</Dim><Btn kind="soft" label="Swap" style={{ minHeight: 46 }} onPress={() => setPlan(applySwap(plan, s, foods))} /></View></View>))}</Card>}
        <Btn icon="cart" label="Shopping list" onPress={() => nav.navigate('Shopping')} />
      </>}
    </Page>
  );
}

const kgText = (g: number) => (g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : `${Math.ceil(g / 10) * 10} g`);
export function Shopping() {
  const nav = useNav(), plan = useLive(getPlan), prices = useLive(getPrices), ticks = useLive(() => getKv<string[]>('ticks') ?? []);
  const foods = getFoods(), p = getProfile()!, list = plan ? shoppingList(plan.days, prices, foods) : [];
  const use = list.reduce((a, l) => a + (l.cost ?? 0), 0), packs = list.reduce((a, l) => a + (l.packCost ?? 0), 0), missing = list.filter((l) => l.cost === null).length;
  return (
    <Page title="Shopping list" onBack={() => nav.goBack()}>
      <Card>
        {missing < list.length ? <><Num style={{ color: C.mango }}>{money(use, p.currency)}</Num><Dim>Cost of the food you will use{missing ? `. ${missing} item${missing > 1 ? 's have' : ' has'} no price and ${missing > 1 ? 'are' : 'is'} not in this total` : ''}.</Dim>
          <T>If you buy full packs: {money(packs, p.currency)}</T></> : <Dim>Add your prices to see a total.</Dim>}
      </Card>
      {list.map((l) => { const on = ticks.includes(l.id), f = foods.get(l.id)!; return (
        <Pressable key={l.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setKv('ticks', on ? ticks.filter((x) => x !== l.id) : [...ticks, l.id])} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, opacity: on ? 0.45 : 1 }}>
          <View style={{ width: 30, height: 30, borderRadius: 8, borderWidth: 2, borderColor: on ? C.mango : C.faint, backgroundColor: on ? C.mango : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={20} color={C.onMango} />}</View>
          <View style={{ flex: 1 }}><T style={{ fontWeight: '600', textDecorationLine: on ? 'line-through' : 'none' }}>{nameOf(f)}</T>
            <Dim>{f.d === 'Egg' ? `${Math.round(l.eat / 50)} eggs` : kgText(l.buy)}{l.packs ? `, ${l.packs} × ${prices.get(l.id)!.label || `${prices.get(l.id)!.grams} g`}` : ''}{f.e && f.d !== 'Egg' ? ', with peel or bones' : ''}</Dim></View>
          <T>{l.cost === null ? 'No price' : money(l.cost, p.currency)}</T>
        </Pressable>); })}
    </Page>
  );
}
