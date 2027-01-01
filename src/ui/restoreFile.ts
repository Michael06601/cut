import { Alert } from 'react-native';
import { File } from 'expo-file-system';
import { restore } from '../data/db';
import { getProfile, reloadFoods } from '../data/store';

/** Lets the user pick a backup and puts it on this phone. Asks first when there is something to replace. */
export async function restoreFromFile(say: (ok: boolean, text: string) => void) {
  try {
    const r = await File.pickFileAsync();
    if (r.canceled) return;
    if (r.result.size > 1e8) throw new Error('That file is too big to be a Cut backup.');
    const text = await r.result.text();
    const go = () => { const why = restore(text); if (!why) reloadFoods(); say(!why, why ?? 'Your backup is back.'); };
    if (!getProfile()) { go(); return; }
    Alert.alert('Replace everything on this phone?', 'Your current food logs, prices, recipes and profile will be replaced by the backup.', [{ text: 'Cancel' }, { text: 'Replace', style: 'destructive', onPress: go }]);
  } catch (e) { say(false, e instanceof Error ? e.message : 'That did not work.'); }
}
