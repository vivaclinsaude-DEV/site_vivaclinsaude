// A missing field is never interpreted as equality: fail open to the existing write path.
export function consultationFieldsChanged(row: Record<string, unknown> | undefined, desired: Record<string, unknown>): boolean {
  if (!row) return true;
  return Object.entries(desired).some(([key, value]) => {
    if (!Object.hasOwn(row, key)) return true;
    const actual = row[key];
    if (actual === value) return false;
    if (actual == null || value == null) return true;
    if (key === 'valor' && (typeof actual === 'number' || typeof actual === 'string') && typeof value === 'number') {
      return String(actual).trim() === '' || !Number.isFinite(Number(actual)) || Number(actual) !== value;
    }
    if (key === 'eh_retorno') return !((actual === true && value === 1) || (actual === false && value === 0));
    if (key === 'hora_consulta' && typeof actual === 'string' && typeof value === 'string') {
      const normalize = (time: string) => time.replace(/^(\d{2}:\d{2}):00(?:\.0+)?$/, '$1');
      return normalize(actual) !== normalize(value);
    }
    return true;
  });
}
