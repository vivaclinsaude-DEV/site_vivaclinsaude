import type { Metadata } from "next";
import ClinicaGeralContent from "./ClinicaGeralContent";

const title =
  "Clínico Geral em Contagem | Consulta Particular Sem Fila | VivaClin";
const description =
  "Consulta particular de clínico geral em Contagem, sem convênio e sem fila. Atestado médico incluso. Presencial no bairro Nacional ou online. Agende com a Dra. Danielle Costa: (31) 92009-0831.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/areas-de-atuacao/clinica-geral" },
  openGraph: {
    title,
    description,
    url: "/areas-de-atuacao/clinica-geral",
    siteName: "VivaClin Saúde",
    locale: "pt_BR",
    type: "website",
  },
};

export default function ClinicaGeralPage() {
  return (
    <main>
      <ClinicaGeralContent />
    </main>
  );
}
