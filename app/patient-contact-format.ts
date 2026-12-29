export function formatPatientPhone(value: string) {
  const text = value.trim();
  if (!/^[\d\s().-]+$/.test(text)) return text;
  const digits = text.replace(/\D/g, "");
  if (digits.length !== 10 && digits.length !== 11) return text;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, -4)}-${digits.slice(-4)}`;
}

export function formatPatientCpf(value: string) {
  const text = value.trim();
  if (!/^[\d\s.-]+$/.test(text)) return text;
  const digits = text.replace(/\D/g, "");
  return digits.length === 11 ? digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : text;
}
