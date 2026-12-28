import type { Metadata } from "next";
import ReumatologiaContent from "./ReumatologiaContent";

const title =
  "Reumatologia em Contagem | VivaClin Saúde";
const description =
  "Atendimento reumatológico particular com a Dra. Juliana Mendonça na VivaClin Saúde, em Contagem - MG. Artrite reumatoide, fibromialgia, artrose, osteoporose e mais.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/areas-de-atuacao/reumatologia" },
  openGraph: {
    title,
    description,
    url: "/areas-de-atuacao/reumatologia",
    siteName: "VivaClin Saúde",
    locale: "pt_BR",
    type: "website",
  },
};

export default function ReumatologiaPage() {
  return (
    <main>
      <ReumatologiaContent />
    </main>
  );
}
