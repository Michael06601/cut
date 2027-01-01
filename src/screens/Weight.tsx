import React, { useState } from 'react';
import { View } from 'react-native';
import { oddWeight } from '../core/progress';
import { kgToLb, lbToKg, parseNum, showWeight } from '../core/units';
import { useLive } from '../data/db';
import { getProfile, getTargets, saveWeight, weighIns } from '../data/store';
import { WeightChart } from '../ui/charts';
import { Btn, Card, Dim, Field, H2, Num, Page, T, Warn } from '../ui/kit';
import { useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';

const big = { fontSize: 24 };

export function WeightCard() {
  const nav = useNav(), p = useLive(getProfile)!, list = useLive(weighIns);
  const change = list.length > 1 ? p.weightKg - list[0].kg : 0, left = p.weightKg - p.goalKg;
  return (
    <Card>
      <H2>Weight</H2>
      <View style={{ flexDirection: 'row', columnGap: 22, rowGap: 8, flexWrap: 'wrap' }}>
        <View><Num style={big}>{showWeight(p.weightKg, p.units)}</Num><Dim>now</Dim></View>
        {Math.abs(change) >= 0.05 && <View><Num style={{ ...big, color: change < 0 ? C.leaf : C.text }}>{change < 0 ? '−' : '+'}{showWeight(Math.abs(change), p.units)}</Num><Dim>so far</Dim></View>}
        <View><Num style={big}>{left > 0.05 ? showWeight(left, p.units) : 'Reached'}</Num><Dim>{left > 0.05 ? 'to go' : 'your goal'}</Dim></View>
      </View>
      {list.length > 1 ? <WeightChart list={list} goalKg={p.goalKg} units={p.units} /> : <Dim>Weigh in once a week, in the morning before you eat. Your chart starts with the second one.</Dim>}
      <Btn kind="soft" icon="plus" label="Add today’s weight" onPress={() => nav.navigate('Weight')} />
    </Card>
  );
}

export function WeightScreen() {
  const nav = useNav(), p = useLive(getProfile)!, imp = p.units === 'imperial';
  const [v, setV] = useState('');
  const n = parseNum(v), kg = imp ? lbToKg(n) : n, ok = kg >= 35 && kg <= 350;
  const save = () => {
    const before = getTargets(p).kcal;
    saveWeight(+kg.toFixed(2));
    const now = getTargets(getProfile()!).kcal;
    nav.goBack();
    toast(now === before ? 'Weight saved.' : `Weight saved. Your target is now ${now.toLocaleString('en')} kcal a day.`);
  };
  return (
    <Page title="Today’s weight" onBack={() => nav.goBack()} foot={<Btn label="Save" disabled={!ok} onPress={save} />}>
      <Field big autoFocus value={v} onChangeText={setV} keyboardType="decimal-pad" unit={imp ? 'lb' : 'kg'} placeholder={String(+(imp ? kgToLb(p.weightKg) : p.weightKg).toFixed(1))} accessibilityLabel="Weight"
        onSubmitEditing={() => ok && save()} error={v !== '' && !ok ? 'Check your weight.' : null} />
      {ok && oddWeight(kg, p.weightKg) && <Warn>That is {showWeight(Math.abs(kg - p.weightKg), p.units)} {kg < p.weightKg ? 'less' : 'more'} than last time. Check it before you save.</Warn>}
      <T>Your weight can move by 1 or 2 kg in a day from water and food. Look at the line over weeks, not one reading.</T>
      <Dim>Your calories and protein are worked out again from the new weight.</Dim>
    </Page>
  );
}
