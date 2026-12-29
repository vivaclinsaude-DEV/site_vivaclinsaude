export type TimestampedMedicalEvolution = {
  timestamp: string;
};

export function medicalTimestampSortKey(timestamp: string) {
  const match = timestamp.match(
    /(\d{1,2})\/(\d{1,2})\/(\d{4})[\s,]+(?:às\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?/i,
  );
  if (!match) return 0;
  const [, day, month, year, hour, minute, second = "0"] = match;
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
}

export function sortMedicalEvolutionsNewestFirst<T extends TimestampedMedicalEvolution>(
  evolutions: T[],
) {
  return evolutions
    .map((evolution, originalIndex) => ({ evolution, originalIndex }))
    .sort((left, right) =>
      medicalTimestampSortKey(right.evolution.timestamp) -
        medicalTimestampSortKey(left.evolution.timestamp) ||
      right.originalIndex - left.originalIndex
    );
}

export function latestClinicalActivitySortKey(
  appointmentDate: string,
  appointmentTime: string,
  evolutions: TimestampedMedicalEvolution[],
) {
  const appointmentKey = Date.parse(`${appointmentDate}T${appointmentTime}:00Z`) || 0;
  return evolutions.reduce(
    (latest, evolution) => Math.max(latest, medicalTimestampSortKey(evolution.timestamp)),
    appointmentKey,
  );
}
