export function normalizeAuthUsername(value: string) {
  const normalized = value
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
  return /^[^@\s]+@gmail$/i.test(normalized) ? `${normalized}.com` : normalized;
}

export function passwordCandidates(password: string, provisional: boolean) {
  const candidates = [password];
  const trimmed = password.trim();
  if (provisional && trimmed && trimmed !== password) candidates.push(trimmed);
  return candidates;
}
