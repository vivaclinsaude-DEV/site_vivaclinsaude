export const SITE_URL = "https://www.vivaclinsaude.com.br";

/**
 * Páginas indexáveis do site. Usado pelo sitemap e pelos links do rodapé.
 * `lastModified`: atualize a data quando o conteúdo da página mudar de verdade
 * (o Google deixa de confiar em datas que mudam sem alteração real).
 */
export const SITE_PAGES = [
  { path: "/", label: "Início", lastModified: "2026-11-18", priority: 1 },
  {
    path: "/areas-de-atuacao/clinica-geral",
    label: "Clínica Geral",
    lastModified: "2026-11-19",
    priority: 0.8,
  },
  {
    path: "/areas-de-atuacao/reumatologia",
    label: "Reumatologia",
    lastModified: "2026-08-11",
    priority: 0.8,
  },
  {
    path: "/areas-de-atuacao/saude-digestiva",
    label: "Saúde Digestiva",
    lastModified: "2026-11-26",
    priority: 0.8,
  },
] as const;

/** Apenas as páginas de especialidade (sem a home). */
export const SPECIALTY_PAGES = SITE_PAGES.filter((p) => p.path !== "/");
