import React, { useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { calcTargets, goalProblem, lowestGoalKg, needsDoctor } from '../core/targets';
import { ACTIVITY, ActivityId, ALLERGIES, CONDITIONS, EQUIPMENT, Profile } from '../core/types';
import { cmToFtIn, ftInToCm, kgToLb, lbToKg, money, parseNum, showWeight } from '../core/units';
import { Btn, Card, Chip, Chips, CutBar, Dim, Field, H1, H2, Num, Page, T, Warn } from '../ui/kit';
import { restoreFromFile } from '../ui/restoreFile';
import { C } from '../ui/theme';

type Draft = Omit<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'goalKg' | 'activity' | 'fitness' | 'weeklyBudget'> & {
  sex: Profile['sex'] | null; activity: ActivityId | null; fitness: Profile['fitness'] | null;
  age: string; height: string; inch: string; weight: string; goal: string; budget: string;
};
const s1 = (n: number) => String(+n.toFixed(1));
function toDraft(p: Profile | null): Draft {
  const imp = p?.units === 'imperial', h = p ? cmToFtIn(p.heightCm) : null;
  return {
    sex: p?.sex ?? null, activity: p?.activity ?? null, fitness: p?.fitness ?? null, age: p ? String(p.age) : '',
    height: p ? (imp ? String(h!.ft) : s1(p.heightCm)) : '', inch: imp ? String(h!.inch) : '',
    weight: p ? s1(imp ? kgToLb(p.weightKg) : p.weightKg) : '', goal: p ? s1(imp ? kgToLb(p.goalKg) : p.goalKg) : '', budget: p ? String(p.weeklyBudget) : '',
    injuries: p?.injuries ?? '', conditions: p?.conditions ?? [], otherCondition: p?.otherCondition ?? '', allergies: p?.allergies ?? [], otherAllergy: p?.otherAllergy ?? '',
    workoutDays: p?.workoutDays ?? 3, currency: p?.currency ?? '₦', equipment: p?.equipment ?? ['stove'], likes: p?.likes ?? '', dislikes: p?.dislikes ?? '', easyToBuy: p?.easyToBuy ?? '',
    bloodGroup: p?.bloodGroup ?? 'A', units: p?.units ?? 'metric',
  };
}
const flip = <V,>(a: V[], v: V) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
const Q = ({ title, children }: { title: string; children: React.ReactNode }) => <View style={{ gap: 8 }}><T style={{ fontWeight: '600' }}>{title}</T>{children}</View>;

export function ProfileForm({ start, onDone, onBack }: { start: Profile | null; onDone: (p: Profile) => void; onBack?: () => void }) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(() => toDraft(start));
  const [tried, setTried] = useState(false), [bad, setBad] = useState<string | null>(null);
  const set = (x: Partial<Draft>) => setD((o) => ({ ...o, ...x }));
  const imp = d.units === 'imperial';
  const toKg = (s: string) => (imp ? lbToKg(parseNum(s)) : parseNum(s));
  const age = parseNum(d.age), kg = toKg(d.weight), goal = toKg(d.goal), budget = d.budget.trim() === '' ? 0 : parseNum(d.budget);
  const cm = imp ? ftInToCm(parseNum(d.height), d.inch.trim() === '' ? 0 : parseNum(d.inch)) : parseNum(d.height);
  const show = (k: number) => showWeight(k, d.units);
  const err = {
    age: !(age >= 13 && age <= 100) ? 'Enter your age in years.' : null,
    height: !(cm >= 120 && cm <= 230) ? 'Check your height.' : null,
    weight: !(kg >= 35 && kg <= 350) ? 'Check your weight.' : null,
    goal: cm >= 120 && kg >= 35 ? goalProblem(goal, kg, cm, show) : null,
    budget: !(budget >= 0) ? 'Enter a number, or leave it empty.' : null,
  };
  const steps = ['About you', 'Your week', 'Health', 'Food and money', 'Your targets'];
  const ok = [
    !!d.sex && !err.age && !err.height && !err.weight && !err.goal,
    !!d.activity && !!d.fitness, true, !err.budget && d.currency.trim() !== '', true,
  ][step];
  const profile = (): Profile => ({
    sex: d.sex!, activity: d.activity!, fitness: d.fitness!, age, heightCm: +cm.toFixed(1), weightKg: +kg.toFixed(2), goalKg: +goal.toFixed(2), weeklyBudget: budget,
    injuries: d.injuries.trim(), conditions: d.conditions, otherCondition: d.otherCondition.trim(), allergies: d.allergies, otherAllergy: d.otherAllergy.trim(), workoutDays: d.workoutDays,
    currency: d.currency.trim(), equipment: d.equipment, likes: d.likes.trim(), dislikes: d.dislikes.trim(), easyToBuy: d.easyToBuy.trim(), bloodGroup: d.bloodGroup, units: d.units,
  });
  const next = () => { if (!ok) { setTried(true); return; } setTried(false); if (step === 4) onDone(profile()); else setStep(step + 1); };
  const back = () => { setTried(false); if (step > 0) setStep(step - 1); else onBack?.(); };
  const backRef = useRef(back); backRef.current = back;
  React.useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (step === 0) return false; backRef.current(); return true; }); return () => h.remove(); }, [step]);
  const e = (m: string | null) => (tried ? m : null);
  const switchUnits = (u: Profile['units']) => {
    if (u === d.units) return;
    const conv = (s: string) => { const n = parseNum(s); return Number.isNaN(n) ? '' : s1(u === 'imperial' ? kgToLb(n) : lbToKg(n)); };
    const h = cmToFtIn(cm);
    set({ units: u, weight: conv(d.weight), goal: conv(d.goal), height: Number.isNaN(cm) ? '' : u === 'imperial' ? String(h.ft) : s1(cm), inch: u === 'imperial' && !Number.isNaN(cm) ? String(h.inch) : '' });
  };

  return (
    <Page key={step} title={steps[step]} onBack={step > 0 || onBack ? back : undefined} right={<Dim style={{ paddingRight: 14 }}>{step + 1} of 5</Dim>}
      foot={<Btn label={step === 4 ? (start ? 'Save changes' : 'Start') : 'Continue'} onPress={next} />}>
      <CutBar value={step + 1} max={5} h={8} />
      {step === 0 && <>
        {!start && <H1 style={{ fontSize: 34, lineHeight: 39 }}>Let’s work out your numbers.</H1>}
        {!start && <Dim>Everything you enter stays on this phone.</Dim>}
        {!start && <Btn kind="soft" label="I have a backup" onPress={() => restoreFromFile((ok, text) => setBad(ok ? null : text))} />}
        {bad && <Warn>{bad}</Warn>}
        <Q title="Units"><Chips><Chip label="kg and km" on={!imp} onPress={() => switchUnits('metric')} /><Chip label="lb and miles" on={imp} onPress={() => switchUnits('imperial')} /></Chips></Q>
        <Q title="Sex"><Chips><Chip label="Male" on={d.sex === 'male'} onPress={() => set({ sex: 'male' })} /><Chip label="Female" on={d.sex === 'female'} onPress={() => set({ sex: 'female' })} /></Chips>
          <Dim style={tried && !d.sex ? { color: C.red } : null}>{tried && !d.sex ? 'Choose one.' : 'The calorie formula needs this.'}</Dim></Q>
        <Field label="Age" value={d.age} onChangeText={(v) => set({ age: v })} keyboardType="number-pad" unit="years" error={e(err.age)} />
        {imp ? <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Height" value={d.height} onChangeText={(v) => set({ height: v })} keyboardType="number-pad" unit="ft" error={e(err.height)} /></View>
          <View style={{ flex: 1 }}><Field label=" " accessibilityLabel="Height, inches" value={d.inch} onChangeText={(v) => set({ inch: v })} keyboardType="number-pad" unit="in" /></View>
        </View> : <Field label="Height" value={d.height} onChangeText={(v) => set({ height: v })} keyboardType="decimal-pad" unit="cm" error={e(err.height)} />}
        <Field label="Weight now" value={d.weight} onChangeText={(v) => set({ weight: v })} keyboardType="decimal-pad" unit={imp ? 'lb' : 'kg'} error={e(err.weight)} />
        <Field label="Goal weight" value={d.goal} onChangeText={(v) => set({ goal: v })} keyboardType="decimal-pad" unit={imp ? 'lb' : 'kg'} error={e(err.goal)}
          hint={!err.height ? `The lowest healthy goal for your height is ${show(lowestGoalKg(cm))}.` : undefined} />
      </>}
      {step === 1 && <>
        <Q title="How active is a normal week?">
          {(Object.keys(ACTIVITY) as ActivityId[]).map((k) => (
            <Card key={k} onPress={() => set({ activity: k })} style={{ gap: 2, borderWidth: 2, borderColor: d.activity === k ? C.mango : C.card }}>
              <T style={{ fontWeight: '700' }}>{ACTIVITY[k].label}</T><Dim>{ACTIVITY[k].hint}</Dim>
            </Card>
          ))}
          <Dim style={tried && !d.activity ? { color: C.red } : null}>Count your job, walking and exercise together. Runs are not added again later.</Dim>
        </Q>
        <Q title="Exercise experience"><Chips>{([['new', 'Just starting'], ['some', 'Some'], ['regular', 'Regular']] as const).map(([k, l]) => <Chip key={k} label={l} on={d.fitness === k} onPress={() => set({ fitness: k })} />)}</Chips>
          {tried && !d.fitness ? <Dim style={{ color: C.red }}>Choose one.</Dim> : null}</Q>
        <Q title="Days a week you can work out"><Chips>{[1, 2, 3, 4, 5, 6].map((n) => <Chip key={n} label={String(n)} on={d.workoutDays === n} onPress={() => set({ workoutDays: n })} />)}</Chips></Q>
      </>}
      {step === 2 && <>
        <Q title="Do any of these apply to you?"><Chips>{CONDITIONS.map((c) => <Chip key={c.id} label={c.label} on={d.conditions.includes(c.id)} onPress={() => set({ conditions: flip(d.conditions, c.id) })} />)}</Chips></Q>
        <Field label="Any other medical condition" value={d.otherCondition} onChangeText={(v) => set({ otherCondition: v })} placeholder="Leave empty if none" />
        {needsDoctor(d) && <Warn>See a doctor before you start this plan, and show them your targets. {d.conditions.includes('chestpain') || d.conditions.includes('heart') ? 'Do not run until they say it is safe. If you get chest pain, stop and call 112.' : ''}</Warn>}
        <Field label="Injuries" value={d.injuries} onChangeText={(v) => set({ injuries: v })} placeholder="For example: left knee" />
        <Q title="Allergies"><Chips>{ALLERGIES.map((a) => <Chip key={a.id} label={a.label} on={d.allergies.includes(a.id)} onPress={() => set({ allergies: flip(d.allergies, a.id) })} />)}</Chips></Q>
        <Field label="Other allergy" value={d.otherAllergy} onChangeText={(v) => set({ otherAllergy: v })} placeholder="Separate with commas" hint="The planner leaves these out. Still check labels: the app only reads food names." />
        <Q title="Blood group"><Chips>{['A', 'B', 'AB', 'O', 'Not sure'].map((b) => <Chip key={b} label={b} on={d.bloodGroup === b} onPress={() => set({ bloodGroup: b })} />)}</Chips><Dim>Saved for your records only. It does not change your food or calories.</Dim></Q>
      </>}
      {step === 3 && <>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 96 }}><Field label="Currency" value={d.currency} onChangeText={(v) => set({ currency: v })} maxLength={4} error={tried && !d.currency.trim() ? 'Needed' : null} /></View>
          <View style={{ flex: 1 }}><Field label="Food budget for a week" value={d.budget} onChangeText={(v) => set({ budget: v })} keyboardType="decimal-pad" error={e(err.budget)} /></View>
        </View>
        <Q title="What can you cook with?"><Chips>{EQUIPMENT.map((q) => <Chip key={q.id} label={q.label} on={d.equipment.includes(q.id)} onPress={() => set({ equipment: flip(d.equipment, q.id) })} />)}</Chips></Q>
        <Field label="Foods you like" value={d.likes} onChangeText={(v) => set({ likes: v })} placeholder="rice, eggs, beans" hint="Separate foods with commas." multiline />
        <Field label="Foods you won’t eat" value={d.dislikes} onChangeText={(v) => set({ dislikes: v })} placeholder="okra" multiline />
        <Field label="Foods that are easy to buy near you" value={d.easyToBuy} onChangeText={(v) => set({ easyToBuy: v })} placeholder="garri, titus, plantain" multiline />
      </>}
      {step === 4 && <TargetSummary p={profile()} />}
    </Page>
  );
}

export function TargetSummary({ p }: { p: Profile }) {
  const t = calcTargets(p), pct = Math.round((1 - t.kcal / t.maintenance) * 100);
  return <>
    {t.seeDoctor && <Warn>See a doctor before you start, and show them these numbers.</Warn>}
    <Card>
      <Dim>Eat each day</Dim>
      <Num style={{ fontSize: 54, lineHeight: 60, color: C.mango }}>{t.kcal.toLocaleString('en')} kcal</Num>
      <View style={{ flexDirection: 'row', gap: 18 }}>
        {([['Protein', t.protein, C.leaf], ['Carbs', t.carbs, C.sky], ['Fat', t.fat, C.plum]] as const).map(([l, v, c]) => <View key={l}><Num style={{ color: c, fontSize: 24 }}>{v} g</Num><Dim>{l}</Dim></View>)}
      </View>
    </Card>
    <Card>
      <H2>How this was worked out</H2>
      <T>Your body uses about {t.resting.toLocaleString('en')} kcal a day at rest. With your activity, about {t.maintenance.toLocaleString('en')} kcal keeps your weight the same.</T>
      {pct > 0 && <T>Your target is {pct}% below that. Expect to lose about {showWeight(t.weeklyLossKg, p.units)} a week, or {t.weeklyLossPct.toFixed(1)}% of your weight.</T>}
      <T>Protein is 1.8 g for each kg of your goal weight. It keeps you full and protects muscle.</T>
      <Dim>This formula is an estimate and can be off by 10% or more.{p.weeklyBudget > 0 ? ` Your food budget is ${money(p.weeklyBudget, p.currency)} a week.` : ''}</Dim>
    </Card>
    {t.notes.map((n) => <Warn key={n}>{n}</Warn>)}
  </>;
}
