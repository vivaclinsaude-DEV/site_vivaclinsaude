"use client";

import { useId, useRef, type ReactNode } from "react";

export function AppointmentActionsMenu({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  return <div className="appointment-actions">
    <button type="button" className="appointment-actions-trigger" popoverTarget={id}
      aria-label={label} title="Mais opções" onClick={event => {
        const panel = menu.current;
        if (!panel || panel.matches(":popover-open")) return;
        const anchor = event.currentTarget.getBoundingClientRect();
        const below = window.innerHeight - anchor.bottom - 12;
        const above = anchor.top - 12;
        const opensAbove = below < 220 && above > below;
        panel.style.right = `${Math.max(8, window.innerWidth - anchor.right)}px`;
        panel.style.maxWidth = `${Math.max(0, anchor.right - 8)}px`;
        panel.style.top = opensAbove ? "auto" : `${anchor.bottom + 4}px`;
        panel.style.bottom = opensAbove ? `${window.innerHeight - anchor.top + 4}px` : "auto";
        panel.style.maxHeight = `${Math.max(0, opensAbove ? above : below)}px`;
      }}><span aria-hidden="true">⋮</span></button>
    <div id={id} ref={menu} popover="auto" className="appointment-actions-panel" role="group" aria-label={label}
      onClick={event => {
        if (event.target instanceof Element && event.target.closest("button") && menu.current?.matches(":popover-open")) {
          menu.current.hidePopover();
        }
      }}>
      {children}
    </div>
  </div>;
}
