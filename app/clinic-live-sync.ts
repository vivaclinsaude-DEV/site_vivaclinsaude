/** Cheap revision checks while the application is visible; occasional full
 * reads also pick up independently updated structured tables. */
export const clinicSyncIntervalMs = 15_000;
export const clinicFullSyncIntervalMs = 120_000;
export const absentClinicVersion = "none";

export const clinicVersionToken = (value: string | null) => {
  if (value === null) return absentClinicVersion;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
};
export const validClinicVersionToken = (value: string) =>
  value === absentClinicVersion || (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && clinicVersionToken(value) === value);

export const sameClinicValue = (a: unknown, b: unknown) =>
  Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

export function hasUnsavedClinicFields(baseline: Record<string, unknown> | null, current: Record<string, unknown>) {
  return Boolean(baseline && Object.entries(current).some(([key, value]) => !sameClinicValue(baseline[key], value)));
}

export function clinicSyncUrl(version: string | undefined, full: boolean) {
  const params = new URLSearchParams({ sync: "1" });
  if (!full && version) params.set("since", version);
  return "/api/clinic-state?" + params;
}

/** A refresh must not apply a response that started before a local write or
 * before a newer snapshot was accepted. */
export class ClinicSyncGate {
  private revision = 0;
  private pending = 0;
  get writing() { return this.pending > 0; }
  get epoch() { return this.revision; }
  beginWrite() { this.pending++; this.revision++; }
  finishWrite() { this.pending = Math.max(0, this.pending - 1); this.revision++; }
  acceptedRead() { this.revision++; }
  canApply(epoch: number, dirty: boolean) { return !this.writing && this.revision === epoch && !dirty; }
}

export function isPullToRefresh(start: { x: number; y: number }, end: { x: number; y: number }) {
  return end.y - start.y >= 85 && Math.abs(end.x - start.x) <= 60;
}

/** Does not hijack scrolling, text selection, or ordinary form controls. */
export function bindClinicSyncTriggers(refresh: (force: boolean) => void, win: Window = window, doc: Document = document,
  intervalMs = clinicSyncIntervalMs) {
  const visible = () => doc.visibilityState === "visible";
  const tick = () => { if (visible()) refresh(false); };
  const resume = () => { if (visible()) refresh(true); };
  const timer = win.setInterval(tick, intervalMs);
  let start: { x: number; y: number } | null = null;
  const onTouchStart = (event: TouchEvent) => {
    start = null;
    const target = event.target instanceof Element ? event.target : null;
    if (event.touches.length !== 1 || !visible() || win.scrollY > 2 || doc.documentElement.scrollTop > 2 ||
        target?.closest("input, textarea, select, [contenteditable], [role=dialog], [role=slider]")) return;
    for (let node = target; node && node !== doc.body; node = node.parentElement) {
      if (node.scrollTop > 2) return;
    }
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (start && touch && visible() && win.scrollY <= 2 && doc.documentElement.scrollTop <= 2 &&
        isPullToRefresh(start, { x: touch.clientX, y: touch.clientY })) refresh(true);
    start = null;
  };
  const cancel = () => { start = null; };
  win.addEventListener("focus", resume);
  win.addEventListener("pageshow", resume);
  win.addEventListener("online", resume);
  doc.addEventListener("visibilitychange", resume);
  doc.addEventListener("touchstart", onTouchStart, { passive: true });
  doc.addEventListener("touchend", onTouchEnd, { passive: true });
  doc.addEventListener("touchcancel", cancel, { passive: true });
  return () => {
    win.clearInterval(timer);
    win.removeEventListener("focus", resume);
    win.removeEventListener("pageshow", resume);
    win.removeEventListener("online", resume);
    doc.removeEventListener("visibilitychange", resume);
    doc.removeEventListener("touchstart", onTouchStart);
    doc.removeEventListener("touchend", onTouchEnd);
    doc.removeEventListener("touchcancel", cancel);
  };
}
