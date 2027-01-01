import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line as Rule, Polyline } from 'react-native-svg';
import { overTarget, weekDays, WeighIn, weightChart } from '../core/progress';
import { dayDate, dayKey, dayLabel, showWeight, Units, weekday } from '../core/units';
import { Dim, T, tap } from './kit';
import { C } from './theme';

const BAR = 40;
export function WeekStrip({ day, eaten, target, onPick }: { day: string; eaten: Map<string, number>; target: number; onPick: (day: string) => void }) {
  const today = dayKey(), top = target * 1.25;
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {weekDays(day).map((d) => {
        const k = eaten.get(d) ?? 0, on = d === day, later = d > today, over = overTarget(k, target);
        return (
          <Pressable key={d} disabled={later} accessibilityRole="button" accessibilityState={{ selected: on, disabled: later }}
            accessibilityLabel={`${weekday(d)} ${dayDate(d).getDate()}${k ? `, ${Math.round(k)} kcal${over ? ', over target' : ''}` : ', nothing logged'}`}
            onPress={() => { tap(); onPick(d); }} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 8, borderRadius: 12, backgroundColor: on ? C.card : 'transparent', opacity: later ? 0.4 : 1 }}>
            <Dim style={{ fontSize: 13, lineHeight: 16, color: on ? C.text : C.dim, fontWeight: on ? '700' : '400' }}>{weekday(d).slice(0, 3)}</Dim>
            <View style={{ width: 16, height: BAR, borderRadius: 4, overflow: 'hidden', backgroundColor: C.raised, justifyContent: 'flex-end' }}>
              <View style={{ height: Math.min(1, k / top) * BAR, backgroundColor: over ? C.red : C.mango, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: (target / top) * BAR, height: 2, backgroundColor: C.faint }} />
            </View>
            <T style={{ fontSize: 15, lineHeight: 18, fontWeight: on ? '800' : '500' }}>{dayDate(d).getDate()}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const H = 130, PAD = 8;
export function WeightChart({ list, goalKg, units }: { list: WeighIn[]; goalKg: number; units: Units }) {
  const [w, setW] = useState(0);
  const first = list[0], last = list[list.length - 1];
  const { points, goalY } = weightChart(list, goalKg, w, H, PAD);
  return (
    <View accessible accessibilityLabel={`Weight chart. ${showWeight(first.kg, units)} on ${dayLabel(first.day)}, ${showWeight(last.kg, units)} on ${dayLabel(last.day)}. Goal ${showWeight(goalKg, units)}.`}>
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && <Svg width={w} height={H}>
          {goalY !== null && <Rule x1={0} x2={w} y1={goalY} y2={goalY} stroke={C.faint} strokeWidth={1.5} strokeDasharray="5 5" />}
          <Polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={C.mango} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (i === points.length - 1 || points.length <= 12) && <Circle key={i} cx={p.x} cy={p.y} r={i === points.length - 1 ? 6 : 4} fill={C.mango} stroke={C.card} strokeWidth={2} />)}
        </Svg>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View><T>{showWeight(first.kg, units)}</T><Dim>{dayLabel(first.day)}</Dim></View>
        {goalY !== null && <Dim>Dashed line: {showWeight(goalKg, units)} goal</Dim>}
        <View style={{ alignItems: 'flex-end' }}><T>{showWeight(last.kg, units)}</T><Dim>{dayLabel(last.day)}</Dim></View>
      </View>
    </View>
  );
}
