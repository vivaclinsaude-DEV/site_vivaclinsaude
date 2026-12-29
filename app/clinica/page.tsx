import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "A clínica" };

export default function ClinicPage() {
  return (
    <>
      <section className="page-hero section-shell">
        <p className="eyebrow"><span /> A Vivaclin</p>
        <h1>Um espaço pensado para acolher.</h1>
        <p>Atendimento multiprofissional com acesso simples para moradores de Pedra Azul e da Regional Nacional de Contagem.</p>
      </section>
      <section className="section-shell page-content clinic-layout">
        <div className="clinic-story">
          <p className="eyebrow"><span /> Nossa proposta</p>
          <h2>Cuidado próximo, coordenado e humano.</h2>
          <p>A Vivaclin Saúde nasceu para facilitar o acesso a consultas de qualidade, reunindo diferentes áreas do cuidado em um ambiente acolhedor e organizado.</p>
          <p>Da escolha da especialidade ao acompanhamento após a consulta, a experiência foi pensada para oferecer clareza e tranquilidade ao paciente.</p>
          <div className="value-list">
            <div><b>01</b><span><strong>Escuta</strong><small>Tempo e atenção para compreender você.</small></span></div>
            <div><b>02</b><span><strong>Clareza</strong><small>Orientações simples em todas as etapas.</small></span></div>
            <div><b>03</b><span><strong>Proximidade</strong><small>Cuidado acessível na Regional Nacional.</small></span></div>
          </div>
        </div>
        <aside className="location-card">
          <div className="map-placeholder" aria-label="Representação da localização da clínica">
            <div className="map-lines" />
            <span className="map-pin" aria-hidden="true">+</span>
          </div>
          <div className="location-details">
            <p className="eyebrow"><span /> Localização</p>
            <h2>Pedra Azul, Contagem/MG</h2>
            <p>Rua Sete de Setembro<br />Regional Nacional</p>
            <small>Número, CEP, telefone e horário de funcionamento serão inseridos após a homologação.</small>
            <Link className="button button-primary" href="/portal-paciente">Portal do Paciente</Link>
          </div>
        </aside>
      </section>
    </>
  );
}
