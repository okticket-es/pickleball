// partidos (y lo que vaya entre ellos) por día natural, para enseñarlos bajo el título de su día
import { startOfDay } from '$lib/format';

export interface DayGroup<T> {
  /** la medianoche local del día. */
  day: number;
  items: T[];
}

/** los elementos, ya ordenados del último al primero, en tramos seguidos por día. */
export function groupByDay<T>(items: readonly T[], at: (item: T) => number): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  items.forEach((item) => {
    const day = startOfDay(at(item));
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  });
  return groups;
}
