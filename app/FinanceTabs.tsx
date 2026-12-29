"use client";

import { useId, useState, type ReactNode } from "react";

type FinancePage = { label: string; content: ReactNode };

export function FinanceTabs({ pages }: { pages: readonly FinancePage[] }) {
  const prefix = useId();
  const [selected, setSelected] = useState(0);

  return <>
    <div className="panel finance-navigation" role="tablist" aria-label="Áreas do painel financeiro">
      {pages.map(({ label }, index) => <button
        key={label}
        id={`${prefix}-tab-${index}`}
        type="button"
        role="tab"
        aria-controls={`${prefix}-page-${index}`}
        aria-selected={selected === index}
        tabIndex={selected === index ? 0 : -1}
        onClick={() => setSelected(index)}
        onKeyDown={event => {
          let next: number;
          switch (event.key) {
            case "ArrowLeft": next = (index + pages.length - 1) % pages.length; break;
            case "ArrowRight": next = (index + 1) % pages.length; break;
            case "Home": next = 0; break;
            case "End": next = pages.length - 1; break;
            default: return;
          }
          event.preventDefault();
          setSelected(next);
          document.getElementById(`${prefix}-tab-${next}`)?.focus();
        }}
      >{label}</button>)}
    </div>
    {pages.map(({ label, content }, index) => <div
      key={label}
      id={`${prefix}-page-${index}`}
      className="finance-tab-content"
      role="tabpanel"
      aria-labelledby={`${prefix}-tab-${index}`}
      hidden={selected !== index}
    >{content}</div>)}
  </>;
}
