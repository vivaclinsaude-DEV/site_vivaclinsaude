import Link from "next/link";

const links = [
  ["Especialidades", "/especialidades"],
  ["Profissionais", "/profissionais"],
  ["Convênios", "/convenios"],
  ["A clínica", "/clinica"],
];

export function SiteHeader() {
  return (
    <>
      <div className="utility-bar">
        <div className="section-shell utility-inner">
          <span>Pedra Azul • Contagem/MG</span>
          <span>Atendimento com hora marcada</span>
        </div>
      </div>
      <header className="site-header">
        <div className="section-shell header-inner">
          <Link className="brand" href="/" aria-label="Vivaclin Saúde — página inicial">
            <span className="brand-mark" aria-hidden="true">V</span>
            <span><b>Viva</b>clin<small>SAÚDE</small></span>
          </Link>
          <nav aria-label="Navegação principal">
            {links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
          </nav>
          <Link className="button button-primary header-button" href="/portal-paciente">Portal do Paciente</Link>
        </div>
      </header>
    </>
  );
}
