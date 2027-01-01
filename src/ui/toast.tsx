import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from './kit';
import { C } from './theme';

type Note = { id: number; text: string; undo?: () => void };
let show: (n: Note) => void = () => {};
let count = 0;
export function toast(text: string, undo?: () => void) {
  show({ id: ++count, text, undo });
  AccessibilityInfo.announceForAccessibility(text);
}

export function ToastHost() {
  const [note, setNote] = useState<Note | null>(null), { bottom } = useSafeAreaInsets();
  useEffect(() => { show = setNote; return () => { show = () => {}; }; }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.undo ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [note]);
  if (!note) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: bottom + 92 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 16, borderRadius: 14, backgroundColor: C.text, elevation: 6 }}>
        <Text style={{ flex: 1, color: C.bg, fontSize: 15, lineHeight: 21, paddingVertical: 12, paddingRight: 12 }}>{note.text}</Text>
        {note.undo && <Pressable accessibilityRole="button" onPress={() => { tap(); note.undo!(); setNote(null); }} style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 16, justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
          <Text style={{ color: C.bg, fontSize: 15, fontWeight: '800', textDecorationLine: 'underline' }}>Undo</Text></Pressable>}
      </View>
    </View>
  );
}
