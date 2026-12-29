export type ScheduleRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly" | "weekdays" | "custom";
export type ScheduleRecurrenceUnit = "day" | "week" | "month";
export type ScheduleUnlockScope = "Período" | "Dia específico" | "Horário específico";

export type ScheduleUnlockRange = {
  id: number;
  scope: ScheduleUnlockScope;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  reason: string;
  createdBy: string;
  createdAt: string;
};

const normalizeProfessionalName = (value = "") => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .replace(/\b(?:dr|dra|doutor|doutora)\.?\b/g, " ")
  .replace(/[^a-z0-9]+/g, " ")
  .trim()
  .replace(/\s+/g, " ");

const scheduleProfessionalNameMatches = (left: string, right: string) => {
  const leftName = normalizeProfessionalName(left);
  const rightName = normalizeProfessionalName(right);
  if (!leftName || !rightName) return false;
  if (leftName === rightName) return true;

  const leftParts = leftName.split(" ");
  const rightParts = rightName.split(" ");
  if (leftParts.length < 2 || rightParts.length < 2 || leftParts[0] !== rightParts[0]) return false;

  const [shorter, longer] = leftParts.length <= rightParts.length
    ? [leftParts, rightParts]
    : [rightParts, leftParts];
  let nextLongerIndex = 0;
  return shorter.every(part => {
    const matchingIndex = longer.indexOf(part, nextLongerIndex);
    if (matchingIndex < 0) return false;
    nextLongerIndex = matchingIndex + 1;
    return true;
  });
};

export type ScheduleBlock = {
  id: number;
  professional: string;
  type: "Dia inteiro" | "Intervalo de horário" | "Período";
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  reason: string;
  timeZone?: string;
  recurrence?: ScheduleRecurrence;
  recurrenceInterval?: number;
  recurrenceUnit?: ScheduleRecurrenceUnit;
  recurrenceWeekdays?: number[];
  recurrenceEndDate?: string;
  createdBy: string;
  createdAt: string;
  status?: "Bloqueada" | "Desbloqueada";
  unblockedBy?: string;
  unblockedAt?: string;
  unblockReason?: string;
  unlockedRanges?: ScheduleUnlockRange[];
};

const minutesFromTime = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

export const isActiveScheduleBlock = (block: ScheduleBlock) =>
  (block.status ?? "Bloqueada") === "Bloqueada";

type ComparableScheduleBlock = Pick<
  ScheduleBlock,
  "professional" | "type" | "startDate" | "endDate" | "startTime" | "endTime"
> & Partial<Pick<ScheduleBlock, "recurrence" | "recurrenceInterval" | "recurrenceUnit" | "recurrenceWeekdays" | "recurrenceEndDate">>;

const dateValue = (date: string) => Date.parse(`${date}T00:00:00Z`);
const dayDifference = (start: string, end: string) => Math.round((dateValue(end) - dateValue(start)) / 86_400_000);
const addDays = (date: string, amount: number) => new Date(dateValue(date) + amount * 86_400_000).toISOString().slice(0, 10);
const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const monthDifference = (start: string, end: string) => {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [endYear, endMonth] = end.split("-").map(Number);
  return (endYear - startYear) * 12 + endMonth - startMonth;
};
const recurrenceOf = (block: ComparableScheduleBlock) => block.recurrence ?? "none";

export function scheduleBlockOccursOn(block: ComparableScheduleBlock, date: string) {
  if (date < block.startDate) return false;
  const recurrence = recurrenceOf(block);
  if (recurrence === "none") return date <= block.endDate;
  if (block.recurrenceEndDate && date > block.recurrenceEndDate) return false;

  const days = dayDifference(block.startDate, date);
  const startDate = new Date(`${block.startDate}T12:00:00Z`);
  const candidate = new Date(`${date}T12:00:00Z`);
  if (recurrence === "daily") return true;
  if (recurrence === "weekly") return weekdayOf(date) === weekdayOf(block.startDate);
  if (recurrence === "weekdays") return weekdayOf(date) >= 1 && weekdayOf(date) <= 5;
  if (recurrence === "monthly") {
    return weekdayOf(date) === weekdayOf(block.startDate) && Math.ceil(candidate.getUTCDate() / 7) === Math.ceil(startDate.getUTCDate() / 7);
  }
  if (recurrence === "yearly") return candidate.getUTCMonth() === startDate.getUTCMonth() && candidate.getUTCDate() === startDate.getUTCDate();

  const interval = Math.max(1, block.recurrenceInterval ?? 1);
  const unit = block.recurrenceUnit ?? "week";
  if (unit === "day") return days % interval === 0;
  if (unit === "month") return monthDifference(block.startDate, date) % interval === 0 && candidate.getUTCDate() === startDate.getUTCDate();
  const weekdays = block.recurrenceWeekdays?.length ? block.recurrenceWeekdays : [weekdayOf(block.startDate)];
  return Math.floor(days / 7) % interval === 0 && weekdays.includes(weekdayOf(date));
}

const weekdayNames = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const monthNames = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function describeScheduleBlockRecurrence(block: ComparableScheduleBlock) {
  const recurrence = recurrenceOf(block);
  const reference = new Date(`${block.startDate}T12:00:00Z`);
  if (recurrence === "none") return "Não se repete";
  if (recurrence === "daily") return "Todos os dias";
  if (recurrence === "weekly") return `Semanal: cada ${weekdayNames[reference.getUTCDay()]}`;
  if (recurrence === "monthly") return `Mensal no(a) ${Math.ceil(reference.getUTCDate() / 7)}º(ª) ${weekdayNames[reference.getUTCDay()]}`;
  if (recurrence === "yearly") return `Anual em ${monthNames[reference.getUTCMonth()]} ${reference.getUTCDate()}`;
  if (recurrence === "weekdays") return "Todos os dias da semana (segunda a sexta-feira)";
  const interval = Math.max(1, block.recurrenceInterval ?? 1);
  const unit = block.recurrenceUnit === "day" ? "dia(s)" : block.recurrenceUnit === "month" ? "mês(es)" : "semana(s)";
  const selectedDays = block.recurrenceUnit === "week" && block.recurrenceWeekdays?.length
    ? ` • ${block.recurrenceWeekdays.map(day => weekdayNames[day]).join(", ")}`
    : "";
  return `Personalizada: a cada ${interval} ${unit}${selectedDays}`;
}

export function scheduleBlocksOverlap(
  left: ComparableScheduleBlock,
  right: ComparableScheduleBlock,
) {
  if (!scheduleProfessionalNameMatches(left.professional, right.professional)) return false;
  const leftUsesTime = left.type === "Intervalo de horário";
  const rightUsesTime = right.type === "Intervalo de horário";
  if (leftUsesTime && rightUsesTime) {
    const leftStart = minutesFromTime(left.startTime);
    const leftEnd = minutesFromTime(left.endTime);
    const rightStart = minutesFromTime(right.startTime);
    const rightEnd = minutesFromTime(right.endTime);
    if (!(leftStart < rightEnd && rightStart < leftEnd)) return false;
  }

  const scanStart = left.startDate > right.startDate ? left.startDate : right.startDate;
  const leftFiniteEnd = recurrenceOf(left) === "none" ? left.endDate : left.recurrenceEndDate;
  const rightFiniteEnd = recurrenceOf(right) === "none" ? right.endDate : right.recurrenceEndDate;
  const finiteEnds = [leftFiniteEnd, rightFiniteEnd].filter((date): date is string => Boolean(date));
  const scanEnd = finiteEnds.length ? finiteEnds.sort()[0] : addDays(scanStart, 1_100);
  if (scanEnd < scanStart) return false;
  for (let offset = 0, date = scanStart; date <= scanEnd && offset <= 1_100; offset += 1, date = addDays(scanStart, offset)) {
    if (scheduleBlockOccursOn(left, date) && scheduleBlockOccursOn(right, date)) return true;
  }
  return false;
}

export function scheduleBlockCovers(
  block: ScheduleBlock,
  professional: string,
  date: string,
  time: string,
  duration: number,
) {
  if (!isActiveScheduleBlock(block)) return false;
  if (!scheduleProfessionalNameMatches(block.professional, professional) || !scheduleBlockOccursOn(block, date)) return false;

  const appointmentStart = minutesFromTime(time);
  const appointmentEnd = appointmentStart + duration;
  const isSelectivelyUnlocked = (block.unlockedRanges ?? []).some(unlock => {
    if (date < unlock.startDate || date > unlock.endDate) return false;
    if (unlock.scope !== "Horário específico") return true;
    const unlockStart = minutesFromTime(unlock.startTime);
    const unlockEnd = minutesFromTime(unlock.endTime);
    return appointmentStart >= unlockStart && appointmentEnd <= unlockEnd;
  });
  if (isSelectivelyUnlocked) return false;
  if (block.type === "Dia inteiro" || block.type === "Período") return true;

  const blockStart = minutesFromTime(block.startTime);
  const blockEnd = minutesFromTime(block.endTime);
  return appointmentStart < blockEnd && blockStart < appointmentEnd;
}

export function addScheduleBlockUnlockRange(
  block: ScheduleBlock,
  unlock: ScheduleUnlockRange,
): ScheduleBlock {
  return {
    ...block,
    unlockedRanges: [...(block.unlockedRanges ?? []), { ...unlock, reason: unlock.reason.trim() }],
  };
}

export function describeScheduleUnlockRange(unlock: ScheduleUnlockRange) {
  const formatDate = (date: string) => date.split("-").reverse().join("/");
  if (unlock.scope === "Horário específico") {
    return `${formatDate(unlock.startDate)} • ${unlock.startTime} às ${unlock.endTime}`;
  }
  if (unlock.scope === "Dia específico" || unlock.startDate === unlock.endDate) {
    return formatDate(unlock.startDate);
  }
  return `${formatDate(unlock.startDate)} a ${formatDate(unlock.endDate)}`;
}

export function markScheduleBlockAsUnblocked(
  block: ScheduleBlock,
  actor: string,
  timestamp: string,
  reason: string,
): ScheduleBlock {
  return {
    ...block,
    status: "Desbloqueada",
    unblockedBy: actor,
    unblockedAt: timestamp,
    unblockReason: reason.trim(),
  };
}
