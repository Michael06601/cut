import { addDays, dayDate, weekStart } from './units';
import type { Plan } from './planner';

export type WeighIn = { day: string; kg: number };

const daysBetween = (a: string, b: string) => Math.round((dayDate(b).getTime() - dayDate(a).getTime()) / 864e5);
export const weekDays = (day: string) => [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(weekStart(day), n));

export function planIndex(plan: Plan | null, day: string): number | null {
  if (!plan) return null;
  const n = daysBetween(plan.start, day);
  return n >= 0 && n < plan.days.length ? n : null;
}

/** Planned days can land a little above the target, so a small overshoot does not count. */
export const overTarget = (kcal: number, target: number) => kcal > target * 1.05;
export const oddWeight = (kg: number, last: number) => Math.abs(kg - last) > last * 0.05;

/** The goal joins the chart once it is within 5 kg. Before that it would squash the line flat. */
export function weightChart(list: WeighIn[], goalKg: number, w: number, h: number, pad: number) {
  const kgs = list.map((x) => x.kg), near = Math.min(...kgs) - goalKg <= 5;
  if (near) kgs.push(goalKg);
  const top = Math.max(...kgs), span = Math.max(top - Math.min(...kgs), 3);
  const days = Math.max(1, daysBetween(list[0].day, list[list.length - 1].day));
  const y = (kg: number) => pad + ((top - kg) / span) * (h - pad * 2);
  return {
    points: list.map((v) => ({ x: pad + (daysBetween(list[0].day, v.day) / days) * (w - pad * 2), y: y(v.kg) })),
    goalY: near ? y(goalKg) : null,
  };
}
