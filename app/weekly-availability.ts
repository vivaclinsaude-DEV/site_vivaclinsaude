export const weeklyIntervals = [10, 15, 20, 30, 45, 60, 90] as const;
export type WeeklyAvailability = { minutes: number; days: number[][] };
export type WeeklySchedules = Record<string, WeeklyAvailability>;

export const weeklyScheduleKey = (professionalId: number, modality: string) => `${professionalId}:${modality}`;

export function validWeeklyAvailability(value: unknown): value is WeeklyAvailability {
  if (!value || typeof value !== "object") return false;
  const { minutes, days } = value as WeeklyAvailability;
  return weeklyIntervals.some(interval => interval === minutes) && Array.isArray(days) && days.length === 7 &&
    days.every(day => Array.isArray(day) && day.length <= 144 && new Set(day).size === day.length &&
      day.every(start => Number.isInteger(start) && start >= 0 && start % minutes === 0 && start + minutes <= 1440));
}

export function weeklyDay(config: WeeklyAvailability | undefined, date: string) {
  return config?.days[new Date(`${date}T12:00:00`).getDay()];
}

export function weeklyWindowAllows(config: WeeklyAvailability | undefined, date: string, start: number, duration: number) {
  if (!config) return true;
  const day = weeklyDay(config, date);
  if (!day) return false;
  for (let cell = Math.floor(start / config.minutes) * config.minutes; cell < start + duration; cell += config.minutes) {
    if (!day.includes(cell)) return false;
  }
  return true;
}


// The professional has one shared time resource. Preserve the union of previously
// marked windows, using the configured online grid if it exists (otherwise in-person).
export function sharedWeeklyAvailability(schedules: WeeklySchedules | undefined, professionalId: number | undefined): WeeklyAvailability | undefined {
  if (professionalId === undefined || !schedules) return undefined;
  const configs = ["Teleconsulta", "Presencial"].map(mode => schedules[weeklyScheduleKey(professionalId, mode)]).filter(validWeeklyAvailability);
  if (!configs.length) return undefined;
  const minutes = configs[0].minutes;
  const days = Array.from({ length: 7 }, (_, day) => {
    const covered = new Uint8Array(1440);
    for (const config of configs) for (const start of config.days[day]) covered.fill(1, start, start + config.minutes);
    const starts: number[] = [];
    for (let start = 0; start + minutes <= 1440; start += minutes) {
      if (covered.subarray(start, start + minutes).every(Boolean)) starts.push(start);
    }
    return starts;
  });
  return { minutes, days };
}

export function sharedWeeklyScheduleUpdate(professionalId: number, value: WeeklyAvailability): WeeklySchedules {
  return Object.fromEntries(["Presencial", "Teleconsulta"].map(mode => [weeklyScheduleKey(professionalId, mode), value]));
}

