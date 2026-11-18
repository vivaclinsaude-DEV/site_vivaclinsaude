/**
 * Promoção temporária "Laser Day".
 *
 * COMO REMOVER: troque `enabled` para `false`. Isso some com a seção da home
 * (components/sections/LaserDay.tsx) e com o item "Laser Day" do menu.
 * Para uma nova edição, basta atualizar os textos/data abaixo e a foto.
 */
export const LASER_DAY = {
  enabled: true,

  /** id da âncora usada pela seção e pelo link do menu */
  anchorId: "laser-day",
  navLabel: "Laser Day",

  eyebrow: "Novidade na clínica",
  title: "Laser Day",
  subtitle: "Depilação a laser o dia todo",

  /** Selo com a data + Black Friday (imagem) */
  dateBadge: {
    image: "/images/laser_black firday data.png",
    width: 2113,
    height: 744,
    alt: "Dia 26/11 — Black Friday",
  },

  highlight: "Agenda aberta",
  highlightNote: "Condições especiais de Black Friday",

  phoneLabel: "(31) 92009-0831",
  whatsappUrl:
    "https://wa.me/5531920090831?text=" +
    encodeURIComponent(
      "Olá! Quero agendar minha depilação a laser no Laser Day (26/11).",
    ),

  location: "Bairro Nacional • Contagem/MG",

  /** Fundo da seção (ondas rosé) */
  background: "/images/laser_bg.png",

  /** Foto em arco já com a plaquinha "Bruna Medeiros · Esteticista" */
  professional: {
    image: "/images/laser_bruna medeiros.png",
    width: 1209,
    height: 1300,
    alt: "Bruna Medeiros, nova esteticista da equipe VivaClin Saúde",
  },
} as const;
