export type ConsultationSchedule = {
  startTime: string;
  endTime: string;
  intervalMinutes: number;
  returnIntervalMinutes: number;
};

export type ConsultationSchedules<T extends string = string> = Record<T, ConsultationSchedule>;

export const DEFAULT_CONSULTATION_START = "08:00";
export const DEFAULT_CONSULTATION_END = "18:00";
export const CONSULTATION_TIME_STEP = 5;

const timePattern = /^(?:[01]\d|2[0-3]):(?:[0-5]\d)$/;

export const consultationMinutesFromTime = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

export const consultationTimeFromMinutes = (totalMinutes: number) => {
  const hour = Math.floor(totalMinutes / 60).toString().padStart(2, "0");
  const minute = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hour}:${minute}`;
};

const normalizeInterval = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  const stepped = Math.round(parsed / CONSULTATION_TIME_STEP) * CONSULTATION_TIME_STEP;
  return Math.max(CONSULTATION_TIME_STEP, Math.min(240, stepped));
};

const normalizeTime = (value: unknown, fallback: string) =>
  typeof value === "string" && timePattern.test(value) ? value : fallback;

export function normalizeConsultationSchedule(
  value: unknown,
  fallback: ConsultationSchedule,
): ConsultationSchedule {
  if (typeof value === "number") {
    return { ...fallback, intervalMinutes: normalizeInterval(value, fallback.intervalMinutes), returnIntervalMinutes: fallback.returnIntervalMinutes || 20 };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;

  const record = value as Partial<ConsultationSchedule>;
  const startTime = normalizeTime(record.startTime, fallback.startTime);
  let endTime = normalizeTime(record.endTime, fallback.endTime);
  if (consultationMinutesFromTime(endTime) <= consultationMinutesFromTime(startTime)) {
    endTime = fallback.endTime;
  }
  const availableMinutes = consultationMinutesFromTime(endTime) - consultationMinutesFromTime(startTime);
  const intervalMinutes = Math.min(
    availableMinutes,
    normalizeInterval(record.intervalMinutes, fallback.intervalMinutes),
  );
  const returnIntervalMinutes = Math.min(
    availableMinutes,
    normalizeInterval(record.returnIntervalMinutes, fallback.returnIntervalMinutes || 20),
  );
  return { startTime, endTime, intervalMinutes, returnIntervalMinutes };
}

export function normalizeConsultationSchedules<T extends string>(
  defaults: ConsultationSchedules<T>,
  value: unknown,
): ConsultationSchedules<T> {
  const saved = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  return Object.fromEntries(
    (Object.keys(defaults) as T[]).map(specialty => [
      specialty,
      normalizeConsultationSchedule(saved[specialty], defaults[specialty]),
    ]),
  ) as ConsultationSchedules<T>;
}

export function consultationStartTimes(schedule: ConsultationSchedule) {
  const start = consultationMinutesFromTime(schedule.startTime);
  const end = consultationMinutesFromTime(schedule.endTime);
  const times: string[] = [];
  for (let minute = start; minute + schedule.intervalMinutes <= end; minute += schedule.intervalMinutes) {
    times.push(consultationTimeFromMinutes(minute));
  }
  return times;
}

export function consultationTimelineTimes(schedule: ConsultationSchedule) {
  const start = consultationMinutesFromTime(schedule.startTime);
  const end = consultationMinutesFromTime(schedule.endTime);
  const times: string[] = [];
  for (let minute = start; minute < end; minute += CONSULTATION_TIME_STEP) {
    times.push(consultationTimeFromMinutes(minute));
  }
  return times;
}

export function consultationBookingTimelineTimes(schedule: ConsultationSchedule) {
  const start = Math.min(
    consultationMinutesFromTime(DEFAULT_CONSULTATION_START),
    consultationMinutesFromTime(schedule.startTime),
  );
  const end = Math.max(
    consultationMinutesFromTime(DEFAULT_CONSULTATION_END),
    consultationMinutesFromTime(schedule.endTime),
  );
  const times: string[] = [];
  for (let minute = start; minute < end; minute += CONSULTATION_TIME_STEP) {
    times.push(consultationTimeFromMinutes(minute));
  }
  return times;
}

export function consultationSlotKind(
  schedule: ConsultationSchedule,
  time: string,
): "available" | "interval" | "not-working" {
  const minute = consultationMinutesFromTime(time);
  const start = consultationMinutesFromTime(schedule.startTime);
  const end = consultationMinutesFromTime(schedule.endTime);
  if (minute < start || minute >= end) return "not-working";
  return consultationStartTimes(schedule).includes(time) ? "available" : "interval";
}
