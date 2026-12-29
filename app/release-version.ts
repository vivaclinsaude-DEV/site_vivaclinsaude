export const APP_RELEASE = "9.7.0";
export const APP_REVISION = 970;

export function nextReleaseVersion(currentVersion: string): string {
  const match = /^(0|[1-9]\d*)\.([0-9])(?:\.([0-9]))?$/.exec(currentVersion.trim());
  if (!match) throw new Error("A versão deve usar o formato principal.secundária.correção, como 9.4.1.");

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3] ?? 0);
  if (patch < 9) return `${major}.${minor}.${patch + 1}`;
  return minor < 9 ? `${major}.${minor + 1}.0` : `${major + 1}.0.0`;
}

export function releaseVersionSequence(currentVersion: string, length = 6): string[] {
  if (!Number.isInteger(length) || length < 1) throw new Error("A sequência deve conter ao menos uma versão.");
  const sequence = [currentVersion.trim()];
  while (sequence.length < length) sequence.push(nextReleaseVersion(sequence.at(-1) as string));
  return sequence;
}
