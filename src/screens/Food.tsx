import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addMacros } from '../core/food';
import { SLOTS } from '../core/types';
import { itemsMacros, mealAllergy } from '../core/planner';
import { planIndex } from '../core/progress';
import { addDays, dayKey, dayLabel, money, weekStart, whole } from '../core/units';
import { useLive } from '../data/db';
import { dayLog, dayTotals, eatenMeals, eatMeal, getFoods, getPlan, getProfile, getTargets, undoLog, weekMoney } from '../data/store';
import { WeekStrip } from '../ui/charts';
import { Btn, Card, CutBar, Dim, H2, IconBtn, Line, Num, Page, T } from '../ui/kit';
import { SLOT_NAME, useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';

export const STATE_LABEL = { r: 'raw weight', c: 'cooked weight', s: 'weight as eaten' };
const SHORT_STATE = { r: ' raw', c: ' cooked', s: '' };
export function FoodTab() {
  const nav = useNav();
  const [picked, setPicked] = useState<string | null>(null);
  const today = dayKey(), day = picked ?? today;
  const p = useLive(getProfile)!, log = useLive(() => dayLog(day), [day]), wk = useLive(() => weekMoney(day), [day]);
  const t = getTargets(p), m = addMacros(log), left = t.kcal - Math.round(m.k), pLeft = t.protein - Math.round(m.p);
  const week = useLive(() => dayTotals(weekStart(day)), [day]), plan = useLive(getPlan), eaten = useLive(eatenMeals), planDay = planIndex(plan, day);
  const moneyLeft = p.weeklyBudget - wk.used;
  const go = (n: number) => { const d = addDays(day, n); setPicked(d === today ? null : d); };
  return (
    <Page title={dayLabel(day)} right={<View style={{ flexDirection: 'row' }}><IconBtn name="back" label="Previous day" onPress={() => go(-1)} />{day < today && <IconBtn name="next" label="Next day" onPress={() => go(1)} />}</View>}>
      <WeekStrip day={day} eaten={week} target={t.kcal} onPick={(d) => setPicked(d === today ? null : d)} />
      <Card style={{ gap: 14, padding: 18 }}>
        <View>
          <Num style={{ fontSize: 58, lineHeight: 64, color: left < 0 ? C.red : C.mango }}>{Math.abs(left).toLocaleString('en')}</Num>
          <T style={{ color: C.dim }}>{left < 0 ? (day === today ? 'kcal over. Tomorrow starts fresh.' : 'kcal over') : `kcal left of ${t.kcal.toLocaleString('en')}`}</T>
        </View>
        <CutBar value={m.k} max={t.kcal} h={18} />
        <View style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T style={{ fontWeight: '600' }}>Protein</T><T>{pLeft > 0 ? `${pLeft} g to go` : 'Target reached'}</T></View>
          <CutBar value={Math.min(m.p, t.protein)} max={t.protein} color={C.leaf} />
        </View>
        <View style={{ flexDirection: 'row', gap: 24 }}>
          <Dim>Carbs {Math.round(m.c)} of {t.carbs} g</Dim><Dim>Fat {Math.round(m.f)} of {t.fat} g</Dim>
        </View>
        {p.weeklyBudget > 0 && <><Line /><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T>Food money left this week</T><Num style={{ fontSize: 20, color: moneyLeft < 0 ? C.red : C.text }}>{money(moneyLeft, p.currency)}</Num></View>
          {wk.unpriced > 0 && <Dim>{wk.unpriced} logged item{wk.unpriced === 1 ? ' has' : 's have'} no price, so the real figure is lower.</Dim>}</>}
      </Card>
      {SLOTS.map((slot) => {
        const list = log.filter((e) => e.slot === slot), sum = addMacros(list);
        const next = planDay === null || list.length ? -1 : plan!.days[planDay].meals.findIndex((x, n) => x.slot === slot && !eaten(planDay, n) && !mealAllergy(x, p, getFoods()));
        const meal = next < 0 ? null : plan!.days[planDay!].meals[next], mm = meal && itemsMacros(meal.items, getFoods());
        return (
          <Card key={slot} style={{ gap: 4, paddingVertical: 10, paddingRight: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <H2 style={{ flex: 1 }}>{SLOT_NAME[slot]}</H2>
              {list.length > 0 ? <Dim>{whole(sum.k)} kcal, {Math.round(sum.p)} g protein</Dim> : <Btn kind="plain" label="Copy" icon="copy" onPress={() => nav.navigate('Copy', { day, slot })} style={{ minHeight: 44, paddingHorizontal: 8 }} />}
              <IconBtn name="plus" label={`Add to ${SLOT_NAME[slot]}`} color={C.mango} onPress={() => nav.navigate('AddFood', { day, slot })} />
            </View>
            {list.map((e) => (
              <Pressable key={e.id} accessibilityRole="button" onPress={() => nav.navigate('LogFood', { foodId: e.food_id ?? '', day, slot, entryId: e.id })} style={({ pressed }) => ({ flexDirection: 'row', gap: 10, minHeight: 50, alignItems: 'center', paddingRight: 10, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1 }}>
                  <T n={1}>{e.name}</T>
                  <Dim>{e.grams ? `${Math.round(e.grams)} g${SHORT_STATE[e.state]}` : 'Calories only'}{e.est ? ', estimate' : ''}{e.cost !== null ? `, ${money(e.cost, p.currency)}` : ''}</Dim>
                </View>
                <Num style={{ fontSize: 18 }}>{Math.round(e.k)}</Num>
              </Pressable>
            ))}
            {meal && mm && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 10, paddingBottom: 4 }}>
              <View style={{ flex: 1 }}><T n={2}>{meal.name}</T><Dim>In your plan: {whole(mm.k)} kcal, {Math.round(mm.p)} g protein</Dim></View>
              <Btn kind="soft" label="I ate this" style={{ minHeight: 46, paddingHorizontal: 14 }} onPress={() => { const at = eatMeal(planDay!, next); toast(`${meal.name} added to ${SLOT_NAME[slot].toLowerCase()}.`, () => undoLog(at)); }} />
            </View>}
          </Card>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn kind="soft" label="Recipes" style={{ flex: 1 }} onPress={() => nav.navigate('Recipes')} />
        <Btn kind="soft" label="My prices" style={{ flex: 1 }} onPress={() => nav.navigate('Prices')} />
      </View>
    </Page>
  );
}
