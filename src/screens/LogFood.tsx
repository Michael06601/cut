import React, { useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { allergyHit, macrosFor, nameOf } from '../core/food';
import { EGG_G } from '../core/meals';
import { Food, FoodState, Slot, SLOTS } from '../core/types';
import { money, parseNum } from '../core/units';
import { one, useLive } from '../data/db';
import { addLog, addQuick, Entry, favs, foodCost, getFoods, getProfile, lastGrams, removeLog, restoreLog, saveCustomFood, sourceOf, toggleFav, undoLog, updateLog } from '../data/store';
import { Btn, Card, Chip, Chips, Dim, Field, H2, IconBtn, MacroRow, Page, T, Warn } from '../ui/kit';
import { Routes, SLOT_NAME, useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';
import { STATE_LABEL } from './Food';

function remove(e: Entry) { removeLog(e.id); toast(`${e.name} removed.`, () => restoreLog(e)); }
const added = (at: string, name: string, slot: Slot) => toast(`${name} added to ${SLOT_NAME[slot].toLowerCase()}.`, () => undoLog(at));

function portions(f: Food): [string, number][] {
  if (/^Egg|^Omelette/.test(nameOf(f))) return [['1 egg', EGG_G], ['2 eggs', EGG_G * 2], ['3 eggs', EGG_G * 3]];
  if (/bread|roll/i.test(f.n)) return [['1 slice', 30], ['2 slices', 60], ['4 slices', 120]];
  if (f.g === 11) return [['1 teaspoon', 5], ['1 tablespoon', 14], ['2 tablespoons', 28]];
  if (f.g === 7 || f.g === 9) return [['Half a palm', 45], ['Palm of your hand', 90], ['2 palms', 180]];
  if (f.g === 6) return [['1 tablespoon', 10], ['Small handful', 28], ['Big handful', 50]];
  if (f.g === 12 || (f.g === 10 && /milk|yog|nono/i.test(nameOf(f)) && !/powder/i.test(nameOf(f)))) return [['Half a cup', 120], ['1 cup', 240], ['Big glass', 350]];
  if (f.g === 5) return [['Small piece', 80], ['Medium fruit', 130], ['Big piece', 250]];
  if (f.g === 4) return [['Handful', 50], ['Half a fist', 75], ['1 fist', 150]];
  return [['Half a fist', 80], ['1 fist', 160], ['2 fists', 320]];
}

export function LogFood() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'LogFood'>>();
  const entry = useLive(() => (params.entryId ? one<Entry>('SELECT * FROM log WHERE id = ?', params.entryId) : null));
  const foods = getFoods(), p = getProfile()!;
  const [id, setId] = useState(params.foodId), [slot, setSlot] = useState<Slot>(params.slot), [est, setEst] = useState(false);
  const last = entry?.grams ?? lastGrams(id);
  const [g, setG] = useState(last ? String(Math.round(last)) : '');
  const fav = useLive(favs).includes(id);
  const base = foods.get(id);
  if (params.entryId && !entry) return null;

  // An entry keeps the values it was saved with, even if the food changed since.
  const f: Food | null = entry
    ? { i: id, n: entry.name, g: base?.g ?? 13, s: entry.state, k: 0, p: 0, f: 0, c: 0, ...(entry.grams ? { k: (entry.k / entry.grams) * 100, p: (entry.p / entry.grams) * 100, f: (entry.f / entry.grams) * 100, c: (entry.c / entry.grams) * 100 } : {}) }
    : base ?? null;
  if (!f) return <Page title="Food" onBack={() => nav.goBack()}><Warn>This food is no longer in the app.</Warn></Page>;
  if (entry && !entry.grams) return (
    <Page title={entry.name} onBack={() => nav.goBack()} foot={<Btn kind="danger" icon="bin" label="Remove" onPress={() => { nav.goBack(); remove(entry); }} />}>
      <Card><MacroRow m={entry} /><Dim>Entered as calories only.</Dim></Card>
    </Page>
  );
  const root = f.r ?? f.i;
  const forms = entry || f.i[0] !== 'F' ? [] : uniqueForms([...foods.values()].filter((x) => x.i === root || x.r === root), id);
  const grams = parseNum(g), ok = grams > 0 && grams <= 5000, m = entry && grams === entry.grams ? entry : macrosFor(f, ok ? grams : 0), hit = allergyHit(f, p);
  const cost = ok ? (entry ? (entry.cost === null ? null : (entry.cost * grams) / entry.grams!) : foodCost(id, grams)) : null;
  const save = () => { if (entry) updateLog(entry, grams, slot); else added(addLog(params.day, slot, f, grams, est), nameOf(f), slot); nav.popTo('Tabs'); };
  return (
    <Page title={nameOf(f)} onBack={() => nav.goBack()} right={entry ? <IconBtn name="bin" label="Remove" color={C.red} onPress={() => { nav.goBack(); remove(entry); }} /> : <IconBtn name="star" label={fav ? 'Remove from favourites' : 'Add to favourites'} color={C.mango} fill={fav ? C.mango : 'none'} onPress={() => toggleFav(id)} />}
      foot={<Btn label={entry ? 'Save' : `Add to ${SLOT_NAME[slot].toLowerCase()}`} disabled={!ok} onPress={save} />}>
      {hit && <Warn>You listed an allergy that matches this food: {hit}.</Warn>}
      {forms.length > 1 && <View style={{ gap: 8 }}><T style={{ fontWeight: '600' }}>How did you weigh it?</T>
        <Chips>{forms.map((x) => <Chip key={x.i} label={formLabel(x)} on={x.i === id} onPress={() => setId(x.i)} />)}</Chips></View>}
      <Field big autoFocus value={g} onChangeText={(v) => { setG(v); setEst(false); }} keyboardType="decimal-pad" unit="g" placeholder="0" accessibilityLabel={`Grams, ${STATE_LABEL[f.s]}`} onSubmitEditing={() => ok && save()}
        hint={`This is the ${STATE_LABEL[f.s]}${est ? '. Rough guess, so weigh it next time if you can' : ''}.`} error={g !== '' && !ok ? 'Enter a weight between 1 and 5,000 g.' : null} />
      <Card><MacroRow m={m} />{cost !== null && <Dim>Costs about {money(cost, p.currency)} at your prices</Dim>}</Card>
      {!entry && <View style={{ gap: 8 }}><T style={{ fontWeight: '600' }}>No scale? Use a rough size</T><Chips>{portions(f).map(([l, n]) => <Chip key={l} label={l} on={est && Number(g) === n} onPress={() => { setG(String(n)); setEst(true); }} />)}</Chips></View>}
      <View style={{ gap: 8 }}><T style={{ fontWeight: '600' }}>Meal</T><Chips>{SLOTS.map((s) => <Chip key={s} label={SLOT_NAME[s]} on={s === slot} onPress={() => setSlot(s)} />)}</Chips></View>
      {base && !entry && <Dim>Source: {sourceOf(base)}. Listed as “{base.n}”.</Dim>}
      {base?.i[0] === 'C' && !entry && <Btn kind="plain" label="Edit this food" onPress={() => nav.navigate('CustomFood', { id: base.i })} />}
    </Page>
  );
}
function uniqueForms(list: Food[], id: string) {
  const by = new Map<string, Food>();
  for (const x of list) { const l = formLabel(x); if (!by.has(l) || x.i === id) by.set(l, x); }
  return [...by.values()];
}
const formLabel = (x: Food) => {
  if (x.s === 'r') return /dry|dried/i.test(x.n) ? 'Dry, before cooking' : 'Raw';
  if (/with cooking liquid/i.test(x.n)) return 'Cooked, with its water';
  if (/, soaked/i.test(x.n)) return 'Soaked, then boiled';
  const m = x.n.match(/boiled|grilled|steamed|fried|stewed|cooked/i);
  return m ? m[0][0].toUpperCase() + m[0].slice(1).toLowerCase() : 'As sold';
};

export function Quick() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'Quick'>>();
  const [name, setName] = useState(''), [k, setK] = useState(''), [pr, setPr] = useState('');
  const kn = parseNum(k), pn = pr.trim() === '' ? 0 : parseNum(pr), ok = kn > 0 && kn <= 5000 && pn >= 0 && pn * 4 <= kn * 1.1;
  return (
    <Page title="Calories only" onBack={() => nav.goBack()} foot={<Btn label="Add" disabled={!ok} onPress={() => { const what = name.trim() || 'Quick entry'; added(addQuick(params.day, params.slot, what, kn, pn), what, params.slot); nav.popTo('Tabs'); }} />}>
      <Dim>For packets and restaurant food that show their calories. It is saved as an estimate, without carbs or fat.</Dim>
      <Field big autoFocus value={k} onChangeText={setK} keyboardType="number-pad" unit="kcal" placeholder="0" accessibilityLabel="Calories" />
      <Field label="Protein, if you know it" value={pr} onChangeText={setPr} keyboardType="decimal-pad" unit="g" error={pn * 4 > kn * 1.1 ? 'That is more protein than those calories can hold.' : null} />
      <Field label="What was it?" value={name} onChangeText={setName} placeholder="Meat pie" />
    </Page>
  );
}

export function CustomFood() {
  const nav = useNav(), { params } = useRoute<RouteProp<Routes, 'CustomFood'>>();
  const old = params.id ? getFoods().get(params.id) : undefined;
  const s = (n?: number) => (n === undefined ? '' : String(+n.toFixed(2)));
  const [v, setV] = useState({ name: old?.n ?? '', k: s(old?.k), p: s(old?.p), f: s(old?.f), c: s(old?.c), source: old ? sourceOf(old).replace('Added by you: ', '') : 'Food label' });
  const [state, setState] = useState<FoodState>(old?.s ?? 's');
  const n = { k: parseNum(v.k), p: parseNum(v.p), f: parseNum(v.f), c: parseNum(v.c) };
  const filled = Object.values(n).every((x) => x >= 0), sum = n.p + n.f + n.c, calc = 4 * n.p + 9 * n.f + 4 * n.c;
  const bad = filled && (n.k > 905 || sum > 101) ? 'These are more than 100 g of food can hold. Check that the label values are per 100 g.' : null;
  const odd = filled && !bad && Math.abs(calc - n.k) > Math.max(40, n.k * 0.25) ? `The protein, fat and carbs add up to about ${Math.round(calc)} kcal. Check the label.` : null;
  const set = (k: keyof typeof v) => (t: string) => setV({ ...v, [k]: t });
  return (
    <Page title={old ? 'Edit food' : 'New food'} onBack={() => nav.goBack()} foot={<Btn label="Save food" disabled={!v.name.trim() || !filled || !!bad} onPress={() => { saveCustomFood(old?.i ?? null, { name: v.name.trim(), state, source: v.source.trim(), ...n }); nav.goBack(); }} />}>
      <Field label="Name" value={v.name} onChangeText={set('name')} autoFocus={!old} />
      <View style={{ gap: 8 }}><T style={{ fontWeight: '600' }}>You will weigh it</T><Chips><Chip label="Raw or dry" on={state === 'r'} onPress={() => setState('r')} /><Chip label="Cooked" on={state === 'c'} onPress={() => setState('c')} /><Chip label="Ready to eat" on={state === 's'} onPress={() => setState('s')} /></Chips></View>
      <H2>Per 100 g</H2>
      <Field label="Calories" value={v.k} onChangeText={set('k')} keyboardType="decimal-pad" unit="kcal" hint="If the label only shows kJ, divide it by 4.184." />
      <Field label="Protein" value={v.p} onChangeText={set('p')} keyboardType="decimal-pad" unit="g" />
      <Field label="Fat" value={v.f} onChangeText={set('f')} keyboardType="decimal-pad" unit="g" />
      <Field label="Carbohydrate" value={v.c} onChangeText={set('c')} keyboardType="decimal-pad" unit="g" />
      {(bad || odd) && <Warn>{bad ?? odd}</Warn>}
      <Field label="Where the numbers come from" value={v.source} onChangeText={set('source')} />
    </Page>
  );
}
