import type { ReactNode } from "react";
import { ClinicWelcomeBanner } from "./ClinicWelcomeBanner";

type PortalAccessLayoutProps = {
  portal: "admin" | "patient";
  variant: "login" | "booking" | "register" | "dashboard";
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  storyFooter?: ReactNode;
};

/** Shared public-facing shell; each portal retains its own authentication and booking logic. */
export function PortalAccessLayout({ portal, variant, eyebrow, title, description, children, storyFooter }: PortalAccessLayoutProps) {
  return (
    <main className={`vivaclin-portal-shell vivaclin-portal-${variant}`} data-portal={portal}>
      <div className="vivaclin-portal-grid">
        <section className="vivaclin-portal-intro">
          <div className="vivaclin-portal-brand" role="img" aria-label="Vivaclin Saúde" />
          <small className="vivaclin-portal-eyebrow">{eyebrow}</small>
          <h1>{title}</h1>
          <p>{description}</p>
        </section>
        <section className="vivaclin-portal-panel">
          <div className="vivaclin-portal-panel-inner">
            <nav className="portal-tabs vivaclin-portal-tabs" aria-label="Escolha do portal">
              {portal === "admin" ? <b aria-current="page">Portal Vivaclin</b> : <a href="/">Portal Vivaclin</a>}
              {portal === "patient" ? <b aria-current="page">Portal do Paciente</b> : <a href="/portal-paciente">Portal do Paciente</a>}
            </nav>
            {children}
          </div>
        </section>
        <section className="vivaclin-portal-story">
          <ClinicWelcomeBanner />
          {storyFooter && <div className="vivaclin-portal-story-footer">{storyFooter}</div>}
        </section>
      </div>
    </main>
  );
}
