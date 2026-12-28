import type { Metadata } from "next";
import SaudeDigestivaContent from "./SaudeDigestivaContent";

const title =
  "Atendimento em Gastroenterologia em Contagem | Consulta Particular | VivaClin";
const description =
  "Atendimento em gastroenterologia com a Dra. Danielle Costa na VivaClin Saúde, em Contagem. Cuidado para azia, refluxo, gastrite ou má digestão. Presencial ou online, no bairro Nacional.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/areas-de-atuacao/saude-digestiva" },
  openGraph: {
    title,
    description,
    url: "/areas-de-atuacao/saude-digestiva",
    siteName: "VivaClin Saúde",
    locale: "pt_BR",
    type: "website",
  },
};

export default function SaudeDigestivaPage() {
  return (
    <main>
      <SaudeDigestivaContent />
    </main>
  );
}
