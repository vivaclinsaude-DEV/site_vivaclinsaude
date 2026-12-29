import type { Metadata } from "next";
import Link from "next/link";
import { professionals } from "../site-data";

export const metadata: Metadata = { title: "Profissionais" };

export default function ProfessionalsPage() {
  return (
    <>
      <section className="page-hero section-shell">
        <p className="eyebrow"><span /> Profissionais</p>
        <h1>Conhecimento técnico com escuta de verdade.</h1>
        <p>Nossos atendimentos combinam atenção, clareza e respeito às necessidades de cada pessoa.</p>
      </section>
      <section className="section-shell page-content professional-list">
        {professionals.map((professional, index) => (
          <article className="professional-card" key={professional.name}>
            <div className={`professional-portrait portrait-${index + 1}`}>
              <span aria-hidden="true">{professional.initials}</span>
              <small>Foto profissional<br />a inserir</small>
            </div>
            <div>
              <p className="professional-specialty">{professional.specialty}</p>
              <h2>{professional.name}</h2>
              <p>{professional.bio}</p>
              <Link className="button button-secondary" href="/portal-paciente">Agendar consulta</Link>
            </div>
          </article>
        ))}
        <aside className="content-note">
          <span aria-hidden="true">i</span>
          <p><b>Equipe em expansão.</b> Os demais perfis profissionais serão adicionados após a validação dos dados e das imagens.</p>
        </aside>
      </section>
    </>
  );
}
