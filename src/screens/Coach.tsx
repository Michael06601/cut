import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { addMacros, macrosFor, nameOf } from '../core/food';
import { CoachState, parseMeal, Parsed } from '../core/coach';
import { SLOTS, Slot } from '../core/types';
import { dayKey, parseNum, weekStart, addDays, whole } from '../core/units';
import { all, db, one, run, useLive } from '../data/db';
import { addLog, dayLog, getFoods, getPrices, getProfile, getSearch, getTargets, stamp, undoLog, weekMoney } from '../data/store';
import { ask, brainState, importBrain, stop, unpackBrain } from '../ai/engine';
import { Btn, Card, Chip, ChipRow, Chips, Dim, Field, H2, IconBtn, Page, T, Warn } from '../ui/kit';
import { picker, SLOT_NAME, slotNow, useNav } from '../ui/nav';
import { toast } from '../ui/toast';
import { C } from '../ui/theme';

type Msg = { id: number; who: 'me' | 'ai' | 'app' | 'safety'; text: string };
function snapshot(): CoachState {
  const p = getProfile()!, day = dayKey(), wk = weekMoney(day), sunday = addDays(weekStart(day), 6);
  let left = 1; while (addDays(day, left - 1) < sunday) left++;
  return { profile: p, targets: getTargets(p), eaten: addMacros(dayLog(day)), moneyLeft: p.weeklyBudget - wk.used, daysLeft: left, unpriced: wk.unpriced, prices: getPrices(), foods: getFoods(), search: getSearch() };
}
const STARTERS = ['What should I eat next?', 'How do I get more protein cheaply?', 'I feel hungry all the time. What helps?', 'Walking or running first?'];

export function CoachTab() {
  const [mode, setMode] = useState<'ask' | 'log'>('ask'), any = useLive(() => all('SELECT 1 FROM chat LIMIT 1')).length > 0;
  const clear = () => Alert.alert('Clear this chat?', 'Your questions and the answers will be deleted from this phone.', [{ text: 'Keep' }, { text: 'Clear', style: 'destructive', onPress: () => { stop(); run('DELETE FROM chat'); } }]);
  return (
    <Page scroll={false} title="Coach" right={mode === 'ask' && any ? <IconBtn name="bin" label="Clear chat" color={C.dim} onPress={clear} /> : undefined}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}><Chips><Chip label="Ask" on={mode === 'ask'} onPress={() => setMode('ask')} /><Chip label="Log by typing" on={mode === 'log'} onPress={() => setMode('log')} /></Chips></View>
      {mode === 'ask' ? <Ask /> : <TypeLog />}
    </Page>
  );
}

function Ask() {
  const list = useLive(() => all<Msg>('SELECT id, who, text FROM chat ORDER BY id DESC LIMIT 60'));
  const [q, setQ] = useState(''), [live, setLive] = useState<string | null>(null), [brain, setBrain] = useState(brainState), [setup, setSetup] = useState<string | null>(null);
  const busy = live !== null;
  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    setQ(''); setLive('');
    const mine = run('INSERT INTO chat (who, text, at) VALUES (?,?,?)', 'me', t, new Date().toISOString());
    const a = await ask(snapshot(), t, setLive);
    // The chat may have been cleared while the answer was being written.
    if (one('SELECT 1 AS x FROM chat WHERE id = ?', mine.lastInsertRowId)) run('INSERT INTO chat (who, text, at) VALUES (?,?,?)', a.from, a.text, new Date().toISOString());
    setLive(null);
  };
  const prepare = async (how: () => Promise<unknown>) => {
    setSetup('');
    try { await how(); setSetup(null); } catch (e) { setSetup(e instanceof Error ? e.message : 'That did not work.'); }
    setBrain(brainState());
  };
  return <>
    {busy && <Awake />}
    <FlatList inverted data={list} keyExtractor={(m) => String(m.id)} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}
      ListHeaderComponent={busy ? <Bubble who="ai" text={live} wait /> : undefined}
      ListFooterComponent={<View style={{ gap: 12 }}>
        {brain !== 'ready' && <Card>
          <H2>{brain === 'packed' ? 'Turn on the AI' : 'AI is not on this phone'}</H2>
          <Dim>{brain === 'packed' ? 'It is already inside this app. It takes about a minute and 700 MB of space, once. After that it works with no internet.' : 'This is the small version of the app. Pick the Cut brain file if you have it. Without it, Coach still answers from your own numbers.'}</Dim>
          {setup ? <Warn>{setup}</Warn> : null}
          {brain === 'packed' ? <Btn busy={setup === ''} label="Turn it on" onPress={() => prepare(unpackBrain)} /> : <Btn busy={setup === ''} kind="soft" label="Choose brain file" onPress={() => prepare(importBrain)} />}
        </Card>}
        {!list.length && <>
          <Dim>Coach runs on your phone and sees only your numbers here. It can still be wrong, and it is not a doctor.</Dim>
          <Chips>{STARTERS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}</Chips></>}
      </View>}
      renderItem={({ item }) => <Bubble who={item.who} text={item.text} />} />
    {list.length > 0 && !busy && !q && <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><ChipRow>{STARTERS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}</ChipRow></View>}
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flex: 1 }}><Field value={q} onChangeText={setQ} placeholder="Ask about food or your plan" maxLength={300} onSubmitEditing={() => send(q)} returnKeyType="send" /></View>
      {busy ? <IconBtn name="stop" label="Stop" color={C.red} onPress={() => { stop(); }} /> : <IconBtn name="send" label="Send" color={C.mango} onPress={() => send(q)} />}
    </View>
  </>;
}
const Awake = () => { useKeepAwake(); return null; };
function Bubble({ who, text, wait }: { who: Msg['who']; text: string; wait?: boolean }) {
  const me = who === 'me';
  return (
    <View style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: me ? C.raised : who === 'safety' ? C.warnBg : C.card, borderRadius: 18, borderBottomRightRadius: me ? 4 : 18, borderBottomLeftRadius: me ? 18 : 4, padding: 14, gap: 4 }}>
      {text ? <T>{text}</T> : null}
      {wait && <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><ActivityIndicator color={C.mango} /><Dim style={{ flexShrink: 1 }}>The AI is thinking. This can take a minute.</Dim></View>}
      {who === 'app' && <Dim style={{ fontSize: 12 }}>From your numbers, without AI</Dim>}
    </View>
  );
}

function TypeLog() {
  const nav = useNav();
  const [text, setText] = useState(''), [slot, setSlot] = useState<Slot>(slotNow()), [rows, setRows] = useState<(Parsed & { g: string })[] | null>(null);
  const alive = useRef(true); useEffect(() => () => { alive.current = false; }, []);
  const read = () => { setRows(parseMeal(text, getSearch()).map((r) => ({ ...r, g: r.grams ? String(r.grams) : '' }))); };
  const good = rows?.filter((r) => r.food && parseNum(r.g) > 0) ?? [], ready = !!rows?.length && good.length === rows.length;
  const total = addMacros(good.map((r) => macrosFor(r.food!, parseNum(r.g))));
  const save = () => { const at = stamp(); db.withTransactionSync(() => good.forEach((r) => addLog(dayKey(), slot, r.food!, parseNum(r.g), r.est, at))); setRows(null); setText(''); toast(`Added to ${SLOT_NAME[slot].toLowerCase()}.`, () => undoLog(at)); };
  const change = (n: number) => { picker.done = (id) => { picker.done = null; const f = getFoods().get(id); if (f && alive.current) setRows((o) => o!.map((r, i) => (i === n ? { ...r, food: f } : r))); }; nav.navigate('PickFood', { title: 'Choose the food' }); };
  return (
    <FlatList data={rows ?? []} keyExtractor={(_, i) => String(i)} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, paddingBottom: 30 }}
      ListHeaderComponent={<View style={{ gap: 12 }}>
        <Field label="What did you eat?" value={text} onChangeText={(v) => { setText(v); setRows(null); }} multiline placeholder="200g boiled rice, 150g boiled beans and 2 boiled eggs" />
        <Btn label="Read it" disabled={text.trim().length < 3} onPress={read} />
        {rows && !rows.length && <Warn>I could not find a food in that. Try “200g boiled rice”.</Warn>}
        {rows && rows.length > 0 && <Dim>Check each food and weight before you save. Tap a name to change it.</Dim>}
      </View>}
      renderItem={({ item: r, index: n }) => (
        <Card>
          <Dim>You wrote: {r.text}</Dim>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Btn kind="soft" label={r.food ? nameOf(r.food) : 'Choose a food'} style={{ flex: 1 }} onPress={() => change(n)} />
            <View style={{ width: 112 }}><Field value={r.g} onChangeText={(v) => setRows(rows!.map((x, i) => (i === n ? { ...x, g: v } : x)))} keyboardType="decimal-pad" unit="g" placeholder="0" accessibilityLabel="Grams" /></View>
            <IconBtn name="close" label="Remove" onPress={() => setRows(rows!.filter((_, i) => i !== n))} />
          </View>
          {r.food && parseNum(r.g) > 0 ? <Dim>{Math.round(macrosFor(r.food, parseNum(r.g)).k)} kcal, {macrosFor(r.food, parseNum(r.g)).p.toFixed(1)} g protein{r.est ? ', counted as large eggs' : ''}</Dim> : <Dim style={{ color: C.red }}>{r.food ? 'How many grams?' : 'No match found'}</Dim>}
        </Card>)}
      ListFooterComponent={rows && rows.length > 0 ? <View style={{ gap: 12 }}>
        <Chips>{SLOTS.map((s) => <Chip key={s} label={SLOT_NAME[s]} on={s === slot} onPress={() => setSlot(s)} />)}</Chips>
        <Btn label={`Save ${whole(total.k)} kcal`} disabled={!ready} onPress={save} /></View> : undefined} />
  );
}
