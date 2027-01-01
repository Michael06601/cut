import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { dayKey, dayLabel, showWeight } from '../core/units';
import { all, dump, getKv, setKv, useLive, wipe } from '../data/db';
import { getProfile, reloadFoods, saveProfile } from '../data/store';
import { Btn, Card, Chip, Chips, Dim, H2, Line, Page, T, Warn } from '../ui/kit';
import { useNav } from '../ui/nav';
import { restoreFromFile } from '../ui/restoreFile';
import { ProfileForm, TargetSummary } from './ProfileForm';

type T1 = { id: number; day: string; kcal: number; protein: number; why: string };
export function YouTab() {
  const nav = useNav(), p = useLive(getProfile)!, hist = useLive(() => all<T1>('SELECT id, day, kcal, protein, why FROM targets ORDER BY id DESC LIMIT 6')), theme = useLive(() => getKv<string>('theme') ?? 'dark');
  return (
    <Page title="You">
      <TargetSummary p={p} />
      <Card><H2>Profile</H2><T>{showWeight(p.weightKg, p.units)} now, {showWeight(p.goalKg, p.units)} goal</T><Dim>Blood group {p.bloodGroup}, saved for your records only.</Dim>
        <Btn kind="soft" label="Update weight or profile" onPress={() => nav.navigate('EditProfile')} /></Card>
      {hist.length > 1 && <Card><H2>Target changes</H2>{hist.map((h) => <View key={h.id}><T>{dayLabel(h.day)}: {h.kcal.toLocaleString('en')} kcal, {h.protein} g protein</T><Dim>{h.why}</Dim></View>)}</Card>}
      <Card><H2>Look</H2><Chips><Chip label="Dark" on={theme === 'dark'} onPress={() => { setKv('theme', 'dark'); }} /><Chip label="Light" on={theme === 'light'} onPress={() => { setKv('theme', 'light'); }} /></Chips></Card>
      <Btn kind="soft" label="Back up or restore" onPress={() => nav.navigate('Backup')} />
      <Btn kind="plain" label="Where the food data comes from" onPress={() => nav.navigate('Sources')} />
    </Page>
  );
}
export function EditProfile() {
  const nav = useNav();
  return <ProfileForm start={getProfile()} onBack={() => nav.goBack()} onDone={(p) => { saveProfile(p, 'You updated your profile.'); nav.goBack(); }} />;
}
export function BackupScreen() {
  const nav = useNav(), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const name = `Cut backup ${dayKey()}.json`;
  const guard = (f: () => Promise<void>) => async () => { try { await f(); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' }); } };
  const toFolder = guard(async () => {
    let dir: Directory; try { dir = await Directory.pickDirectoryAsync(); } catch { return; }
    const f = dir.createFile(name, 'application/json'), text = JSON.stringify(dump());
    await f.write(text);
    if ((await f.text()) !== text) throw new Error('The file did not save fully. Try another folder.');
    setMsg({ ok: true, text: `Saved as “${name}”.` });
  });
  const share = guard(async () => { const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); await f.write(JSON.stringify(dump())); await Sharing.shareAsync(f.uri, { mimeType: 'application/json' }); });
  const load = () => restoreFromFile((ok, text) => setMsg({ ok, text }));
  return (
    <Page title="Back up or restore" onBack={() => nav.goBack()}>
      <T>Removing the app deletes your data, so save a backup now and then. It works without internet.</T>
      <Warn>The file holds your weight, health answers and food logs, and it is not locked. Keep it somewhere private.</Warn>
      {msg && <Card><T>{msg.text}</T></Card>}
      <Btn label="Save to a folder" onPress={toFolder} />
      <Btn kind="soft" label="Send to another app" onPress={share} />
      <Line />
      <Btn kind="soft" label="Restore from a file" onPress={load} />
      <Btn kind="danger" label="Delete all my data" onPress={() => Alert.alert('Delete everything?', 'This removes your profile, logs, prices and recipes from this phone. It cannot be undone.', [{ text: 'Keep' }, { text: 'Delete', style: 'destructive', onPress: () => { wipe(); reloadFoods(); } }])} />
    </Page>
  );
}
export function Sources() {
  const nav = useNav();
  return (
    <Page title="Sources" onBack={() => nav.goBack()}>
      <Card><H2>West African foods</H2><T>Vincent A. and others. FAO/INFOODS Food Composition Table for Western Africa (2019). Rome, FAO. Licence: CC BY-NC-SA 3.0 IGO.</T><Dim>Everyday names were added. Nutrition values were not changed. This licence does not allow the data to be sold.</Dim></Card>
      <Card><H2>Other foods</H2><T>U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, SR Legacy (April 2018).</T><Dim>Public domain. Carbohydrate is shown without fibre, to match the FAO table.</Dim></Card>
      <Card><H2>Raw to cooked</H2><T>Cooked entries, cooking yields and the share of a food you can eat come from the FAO table. Your own pot may lose more or less water, so weigh raw when you can.</T></Card>
      <Card><H2>AI</H2><T>LFM2.5 1.2B Instruct by Liquid AI, LFM Open License v1.0. It runs on this phone.</T></Card>
    </Page>
  );
}
