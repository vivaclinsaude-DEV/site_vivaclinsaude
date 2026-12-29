import type { Metadata } from "next";
import Link from "next/link";
import { specialties } from "../site-data";

export const metadata: Metadata = { title: "Especialidades" };

export default function SpecialtiesPage() {
  return (
    <>
      <section className="page-hero section-shell">
        <p className="eyebrow"><span /> Especialidades</p>
        <h1>Cuidado completo, com o olhar certo para você.</h1>
        <p>Conheça as áreas de atendimento da Vivaclin e encontre o acompanhamento adequado para cada momento.</p>
      </section>
      <section className="section-shell page-content">
        <div className="specialty-grid specialty-full-grid">
          {specialties.map((item, index) => (
            <article className="specialty-card specialty-detail" id={item.slug} key={item.slug}>
              <div className="specialty-card-top">
                <span className={`tile-icon tile-${(index % 4) + 1}`} aria-hidden="true">{item.initials}</span>
                <span className="duration">{item.duration}</span>
              </div>
              <h2>{item.name}</h2>
              <p>{item.description}</p>
              <Link href="/portal-paciente">Solicitar agendamento →</Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
