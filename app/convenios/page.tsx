import type { Metadata } from "next";
import Link from "next/link";
import { agreements } from "../site-data";

export const metadata: Metadata = { title: "Convênios" };

export default function AgreementsPage() {
  return (
    <>
      <section className="page-hero section-shell">
        <p className="eyebrow"><span /> Convênios e benefícios</p>
        <h1>Mais caminhos para cuidar da sua saúde.</h1>
        <p>Consulte as opções de atendimento e confirme previamente a cobertura para a especialidade desejada.</p>
      </section>
      <section className="section-shell page-content">
        <div className="agreement-grid">
          {agreements.map((agreement) => (
            <article className="agreement-card" key={agreement.name}>
              <span aria-hidden="true">{agreement.name.slice(0, 2).toUpperCase()}</span>
              <div><h2>{agreement.name}</h2><p>{agreement.detail}</p></div>
            </article>
          ))}
        </div>
        <div className="coverage-callout">
          <div><p className="eyebrow eyebrow-light"><span /> Antes da consulta</p><h2>Confirme sua elegibilidade</h2><p>A cobertura pode variar por plano, especialidade e regras de autorização. A equipe da clínica poderá orientar a conferência.</p></div>
          <Link className="button button-light" href="/portal-paciente">Solicitar agendamento →</Link>
        </div>
      </section>
    </>
  );
}
