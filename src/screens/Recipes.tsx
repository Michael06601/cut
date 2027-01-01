import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { nameOf, recipeResult } from '../core/food';
import { dayKey, money, parseNum } from '../core/units';
import { useLive } from '../data/db';
import { getFoods, getPrices, getProfile, recipeItems, recipes, removePrice, removeRecipe, saveRecipe, setPrice } from '../data/store';
import { PLANNER_FOODS } from '../core/meals';
import { pricePerGram } from '../core/food';
import { Btn, Card, Dim, Field, H2, Icon, IconBtn, MacroRow, Page, T, Warn } from '../ui/kit';
import { picker, Routes, slotNow, useNav } from '../ui/nav';
import { C } from '../ui/theme';
import { StateBadge } from './AddFood';

export function Recipes() {
  const nav = useNav(), list = useLive(recipes), foods = getFoods();
  return (
    <Page title="Recipes" onBack={() => nav.goBack()} foot={<Btn icon="plus" label="New recipe" onPress={() => nav.navigate('Recipe', {})} />}>
      {!list.length && <Dim>Cook a pot of stew or jollof once, weigh it, and log your plate in grams every time after.</Dim>}
      {list.map((r) => { const f = foods.get(r.id); return (
        <Card key={r.id}>
          <H2>{r.name}</H2>{f && <Dim>{Math.round(f.k)} kcal, {f.p.toFixed(1)} g protein per 100 g cooked</Dim>}
          <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Log a portion" style={{ flex: 1 }} onPress={() => nav.navigate('LogFood', { foodId: r.id, day: dayKey(), slot: slotNow() })} /><Btn kind="soft" label="Edit" onPress={() => nav.navigate('Recipe', { id: r.id })} /></View>
        </Card>); })}
    </Page>
  );
}

export function Recipe() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'Recipe'>>();
  const old = params.id ? recipes().find((r) => r.id === params.id) : undefined;
  const [name, setName] = useState(old?.name ?? ''), [cooked, setCooked] = useState(old ? String(old.cooked) : '');
  const [items, setItems] = useState(() => (old ? recipeItems(old.id).map((i) => ({ food_id: i.food_id, g: String(i.grams) })) : []));
  const foods = getFoods(), p = getProfile()!;
  const nums = items.map((i) => ({ food_id: i.food_id, grams: parseNum(i.g) })), good = nums.filter((i) => i.grams > 0);
  const w = parseNum(cooked), r = recipeResult(good, w > 0 ? w : 0, getPrices(), foods);
  const raw = good.reduce((a, i) => a + i.grams, 0);
  const ok = !!name.trim() && items.length > 0 && good.length === items.length && w > 0;
  const add = () => { picker.done = (id) => { picker.done = null; setItems((o) => [...o, { food_id: id, g: '' }]); }; nav.navigate('PickFood', { title: 'Add an ingredient' }); };
  return (
    <Page title={old ? 'Edit recipe' : 'New recipe'} onBack={() => nav.goBack()} right={old ? <IconBtn name="bin" label="Delete recipe" color={C.red} onPress={() => Alert.alert('Delete this recipe?', 'Meals you already logged stay as they are.', [{ text: 'Keep' }, { text: 'Delete', style: 'destructive', onPress: () => { nav.goBack(); removeRecipe(old.id); } }])} /> : undefined}
      foot={<Btn label="Save recipe" disabled={!ok} onPress={() => { saveRecipe(old?.id ?? null, name.trim(), w, good); nav.goBack(); }} />}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Tomato stew" />
      <H2>Ingredients</H2>
      {items.map((i, n) => { const f = foods.get(i.food_id); return (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 3, alignItems: 'flex-start' }}><T n={2}>{f ? nameOf(f) : 'Removed food'}</T>{f && <StateBadge f={f} />}</View>
          <View style={{ width: 118 }}><Field value={i.g} onChangeText={(v) => setItems(items.map((q, k) => (k === n ? { ...q, g: v } : q)))} keyboardType="decimal-pad" unit="g" placeholder="0" accessibilityLabel={`Grams of ${f ? nameOf(f) : 'food'}`} /></View>
          <IconBtn name="close" label="Remove" onPress={() => setItems(items.filter((_, k) => k !== n))} />
        </View>); })}
      <Btn kind="soft" icon="plus" label="Add an ingredient" onPress={add} />
      <Field label="Total weight after cooking" value={cooked} onChangeText={setCooked} keyboardType="decimal-pad" unit="g" hint="Weigh the full pot, then take away the weight of the empty pot." />
      {w > 0 && raw > 0 && w > raw * 4 && <Warn>That is more than 4 times the ingredients. Did you take away the weight of the pot?</Warn>}
      {good.length > 0 && w > 0 && <Card><T style={{ fontWeight: '700' }}>Per 100 g cooked</T><MacroRow m={r.per100} />
        <Dim>{r.cost !== null ? `The whole pot costs about ${money(r.cost, p.currency)}.` : `No price yet for ${r.unpriced.map((i) => nameOf(foods.get(i)!).toLowerCase()).join(', ')}.`}</Dim></Card>}
    </Page>
  );
}

export function Prices() {
  const nav = useNav(), prices = useLive(getPrices), foods = getFoods(), p = getProfile()!;
  const have = [...prices.keys()].filter((i) => foods.has(i)), need = PLANNER_FOODS.filter((i) => !prices.has(i));
  const add = () => { picker.done = (id) => { picker.done = null; nav.navigate('Price', { foodId: id }); }; nav.navigate('PickFood', { title: 'Which food?' }); };
  const Row = ({ id }: { id: string }) => { const f = foods.get(id)!, pr = prices.get(id); return (
    <Card onPress={() => nav.navigate('Price', { foodId: id })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
      <View style={{ flex: 1 }}><T style={{ fontWeight: '600' }}>{nameOf(f)}</T>{pr ? <Dim>{money(pr.amount, p.currency)} for {pr.label ? `${pr.label}` : ''}{pr.label && nameOf(f) === 'Egg' ? '' : `${pr.label ? ', ' : ''}${pr.grams} g`}. Set on {pr.updated}</Dim> : null}</View>
      {pr && f.p > 5 ? <Dim>{money((3000 / f.p) * pricePerGram(pr, f), p.currency)} per 30 g protein</Dim> : <Icon name={pr ? 'next' : 'plus'} size={20} color={C.dim} />}
    </Card>); };
  return (
    <Page title="My prices" onBack={() => nav.goBack()} foot={<Btn icon="plus" label="Price another food" onPress={add} />}>
      <Dim>Enter what you really pay. The app never guesses a price, so meals show a cost only when their foods are priced.</Dim>
      {have.map((i) => <Row key={i} id={i} />)}
      {need.length > 0 && <H2>Used by the planner, no price yet</H2>}
      {need.map((i) => <Row key={i} id={i} />)}
    </Page>
  );
}
export function PriceEdit() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'Price'>>();
  const f = getFoods().get(params.foodId)!, old = getPrices().get(params.foodId), p = getProfile()!;
  const egg = nameOf(f) === 'Egg';
  const shell = 50 / (f.e ?? 1);
  const [amount, setAmount] = useState(old ? String(old.amount) : ''), [g, setG] = useState(old ? String(egg ? Math.round(old.grams / shell) : old.grams) : ''), [label, setLabel] = useState(old?.label ?? '');
  const a = parseNum(amount), w = parseNum(g) * (egg ? shell : 1), ok = a > 0 && w > 0;
  const per = ok ? pricePerGram({ food_id: f.i, amount: a, grams: w, label, updated: '' }, f) : 0;
  return (
    <Page title={nameOf(f)} onBack={() => nav.goBack()} right={old ? <IconBtn name="bin" label="Remove price" color={C.red} onPress={() => { nav.goBack(); removePrice(f.i); }} /> : undefined}
      foot={<Btn label="Save price" disabled={!ok} onPress={() => { setPrice(f.i, a, +w.toFixed(1), label.trim() || (egg ? `${Math.round(parseNum(g))} eggs` : '')); nav.goBack(); }} />}>
      <Field big autoFocus label={`What you paid (${p.currency})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <Field big label={egg ? 'How many eggs' : 'How much it weighed'} value={g} onChangeText={setG} keyboardType="decimal-pad" unit={egg ? 'eggs' : 'g'} placeholder="0"
        hint={egg ? 'A crate is 30.' : `Weigh it as you bought it${f.e ? ', with its peel, shell or bones. The app takes those off for you' : ''}. 1 kg is 1000 g.`} />
      {!egg && <Field label="How it is sold (optional)" value={label} onChangeText={setLabel} placeholder="1 derica, 1 paint, 1 tin" />}
      {ok && <Card><T>{money(per * 100, p.currency)} for 100 g you can eat</T>{f.p > 3 && <T>{money((3000 / f.p) * per, p.currency)} for 30 g of protein</T>}</Card>}
    </Page>
  );
}
