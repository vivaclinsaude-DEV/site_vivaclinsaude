const parseDateParts = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  if (month < 1 || month > 12 || day < 1 || day > new Date(year, month, 0).getDate()) return null;
  return { year, month, day };
};

export function patientAgeAt(birthDate = "", referenceDate = "") {
  const birth = parseDateParts(birthDate);
  const reference = parseDateParts(referenceDate);
  if (!birth || !reference) return null;

  let age = reference.year - birth.year;
  if (reference.month < birth.month || (reference.month === birth.month && reference.day < birth.day)) age -= 1;
  return age >= 0 ? age : null;
}

export function patientAgeLabel(birthDate = "", referenceDate = "") {
  const age = patientAgeAt(birthDate, referenceDate);
  if (age === null) return "Idade não informada";
  return `${age} ${age === 1 ? "ano" : "anos"}`;
}
