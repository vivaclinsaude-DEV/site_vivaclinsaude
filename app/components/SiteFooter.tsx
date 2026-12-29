import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="section-shell footer-grid">
        <div>
          <Link className="brand brand-footer" href="/">
            <span className="brand-mark" aria-hidden="true">V</span>
            <span><b>Viva</b>clin<small>SAÚDE</small></span>
          </Link>
          <p>Cuidado próximo, simples e humano.</p>
        </div>
        <div><h2>Navegue</h2><Link href="/especialidades">Especialidades</Link><Link href="/profissionais">Profissionais</Link><Link href="/convenios">Convênios</Link></div>
        <div><h2>Atendimento</h2><Link href="/portal-paciente">Portal do Paciente</Link><Link href="/clinica">Localização</Link><span>Pedra Azul • Contagem/MG</span></div>
      </div>
      <div className="section-shell footer-bottom">
        <span>© 2026 Vivaclin Saúde. Protótipo para homologação.</span>
        <span>Em caso de urgência, procure o serviço de emergência mais próximo.</span>
      </div>
    </footer>
  );
}
