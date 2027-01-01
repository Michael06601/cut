import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Polygon } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { C, HEAD, NUM } from './theme';

const ICONS = {
  food: 'M4 11h16M5 11a7 7 0 0 0 14 0M8 21h8M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3',
  plan: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 14h6',
  coach: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', check: 'M5 12.5l4.5 4.5L19 7', copy: 'M9 9h11v11H9zM5 15V4h11',
  star: 'M12 4l2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.7z', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', cart: 'M3 5h3l2 10h10l2-7H7M10 19.5v.1M17 19.5v.1', shuffle: 'M4 7h4l8 10h4M4 17h4l2-2.5M14 9.5L16 7h4M18 5l2 2-2 2M18 15l2 2-2 2', send: 'M4 12l16-8-6 16-3-6z', stop: 'M7 7h10v10H7z',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 24, color = C.text, fill = 'none' }: { name: IconName; size?: number; color?: string; fill?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill={fill} /></Svg>
);

export const tap = () => { Haptics.selectionAsync().catch(() => {}); };
type TP = { children: ReactNode; style?: StyleProp<TextStyle>; n?: number };
export const H1 = ({ children, style }: TP) => <Text accessibilityRole="header" style={[{ fontFamily: HEAD, fontSize: 30, lineHeight: 35, color: C.text }, style]}>{children}</Text>;
export const H2 = ({ children, style }: TP) => <Text accessibilityRole="header" style={[{ fontFamily: HEAD, fontSize: 20, lineHeight: 26, color: C.text }, style]}>{children}</Text>;
export const T = ({ children, style, n }: TP) => <Text numberOfLines={n} style={[{ fontSize: 16, lineHeight: 23, color: C.text }, style]}>{children}</Text>;
export const Dim = ({ children, style, n }: TP) => <Text numberOfLines={n} style={[{ fontSize: 14, lineHeight: 20, color: C.dim }, style]}>{children}</Text>;
export const Num = ({ children, style }: TP) => <Text style={[{ fontFamily: NUM, fontSize: 28, color: C.text, fontVariant: ['tabular-nums'] }, style]}>{children}</Text>;

export function Btn({ label, onPress, kind = 'main', icon, disabled, style, busy }: { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'plain' | 'danger'; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = kind === 'main' ? C.mango : kind === 'plain' ? 'transparent' : C.raised;
  const fg = kind === 'main' ? C.onMango : kind === 'danger' ? C.red : kind === 'plain' ? C.mango : C.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled || busy} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ minHeight: 54, borderRadius: 14, paddingHorizontal: 18, backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 17, fontWeight: '700', flexShrink: 1, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
export const IconBtn = ({ name, label, onPress, color, fill }: { name: IconName; label: string; onPress: () => void; color?: string; fill?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
    <Icon name={name} color={color} fill={fill} />
  </Pressable>
);
export const Chip = ({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={() => { tap(); onPress(); }}
    style={{ minHeight: 46, paddingHorizontal: 15, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? C.mango : C.raised }}>
    <Text style={{ color: on ? C.onMango : C.text, fontSize: 15, fontWeight: on ? '700' : '500' }}>{label}</Text>
  </Pressable>
);
export const Chips = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
export function ChipRow({ children, at = 0 }: { children: ReactNode; at?: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      onContentSizeChange={(w) => ref.current?.scrollTo({ x: at * w - 60, animated: false })}>{children}</ScrollView>
  );
}
export const Card = ({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) => {
  const s: ViewStyle = { backgroundColor: C.card, borderRadius: 18, padding: 16, gap: 10 };
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, { opacity: pressed ? 0.7 : 1 }, style]}>{children}</Pressable> : <View style={[s, style]}>{children}</View>;
};
export const Warn = ({ children }: { children: ReactNode }) => (
  <View style={{ backgroundColor: C.warnBg, borderRadius: 14, padding: 14 }}><T style={{ fontSize: 15, lineHeight: 21 }}>{children}</T></View>
);
export const Line = () => <View style={{ height: 1, backgroundColor: C.line }} />;

export function Field({ label, hint, unit, big, error, ...p }: TextInputProps & { label?: string; hint?: string; unit?: string; big?: boolean; error?: string | null }) {
  const [on, setOn] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T style={{ fontWeight: '600' }}>{label}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.raised, borderRadius: 14, borderWidth: 2, borderColor: error ? C.red : on ? C.mango : C.raised, paddingHorizontal: 14 }}>
        <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={C.faint} selectionColor={C.mango} selectTextOnFocus={big} {...p}
          onFocus={(e) => { setOn(true); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); p.onBlur?.(e); }}
          style={[{ flex: 1, minHeight: big ? 72 : 52, color: C.text, fontSize: big ? 38 : 17, paddingVertical: 8 }, big ? { fontFamily: NUM } : null, p.multiline ? { textAlignVertical: 'top', minHeight: 80 } : null]} />
        {unit ? <T style={{ color: C.dim, fontSize: big ? 22 : 16, lineHeight: big ? 28 : 22 }}>{unit}</T> : null}
      </View>
      {error ? <Dim style={{ color: C.red }}>{error}</Dim> : hint ? <Dim>{hint}</Dim> : null}
    </View>
  );
}

export function CutBar({ value, max, color = C.mango, h = 14 }: { value: number; max: number; color?: string; h?: number }) {
  const [w, setW] = useState(0);
  const over = max > 0 && value > max, part = Math.min(1, Math.max(0, max > 0 ? value / max : 0));
  const slide = useRef(new Animated.Value(0)).current, full = w + h * 0.7;
  useEffect(() => { Animated.timing(slide, { toValue: part, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [part]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h, borderRadius: 4, overflow: 'hidden', backgroundColor: C.raised }}>
      {w > 0 ? <Animated.View style={{ width: full, height: h, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-full, 0] }) }] }}>
        <Svg width={full} height={h}><Polygon points={`0,0 ${full},0 ${w},${h} 0,${h}`} fill={over ? C.red : color} /></Svg></Animated.View> : null}
    </View>
  );
}

export function Page({ title, onBack, right, children, foot, scroll = true }: { title?: string; onBack?: () => void; right?: ReactNode; children: ReactNode; foot?: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView edges={onBack || foot ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {title || onBack ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: onBack ? 4 : 18, paddingRight: 6 }}>
            {onBack ? <IconBtn name="back" label="Back" onPress={onBack} /> : null}
            <H1 style={{ flex: 1, fontSize: onBack ? 22 : 30, lineHeight: onBack ? 28 : 36 }}>{title}</H1>
            {right}
          </View>
        ) : null}
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 36, gap: 14 }}>{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
        {foot ? <View style={{ padding: 16, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: C.line }}>{foot}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export const MacroRow = ({ m, dp = 0 }: { m: { k: number; p: number; f: number; c: number }; dp?: number }) => (
  <View style={{ flexDirection: 'row' }}>
    {([['kcal', m.k, C.mango, ''], ['Protein', m.p, C.leaf, 'g'], ['Carbs', m.c, C.sky, 'g'], ['Fat', m.f, C.plum, 'g']] as const).map(([l, v, col, u]) => (
      <View key={l} style={{ flex: 1 }}>
        <Num style={{ fontSize: 24, lineHeight: 30, color: col }}>{l === 'kcal' ? Math.round(v) : +v.toFixed(dp || (v < 10 ? 1 : 0))}{u}</Num>
        <Dim style={{ fontSize: 13 }}>{l}</Dim>
      </View>
    ))}
  </View>
);
