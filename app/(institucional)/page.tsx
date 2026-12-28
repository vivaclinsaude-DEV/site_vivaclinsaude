import type { Metadata } from "next";
import Consultorio from "@/components/sections/Consultorio";
import CTAFinal from "@/components/sections/CTAFinal";
import EspecialidadesGrid from "@/components/sections/EspecialidadesGrid";
import Footer from "@/components/sections/Footer";
import Header from "@/components/sections/Header";
import Hero from "@/components/sections/Hero";
import LaserDay from "@/components/sections/LaserDay";
import SobreNos from "@/components/sections/SobreNos";

const title = "VivaClin Saúde";
const description = "Cuidar com empatia é o nosso jeito de fazer medicina.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "VivaClin Saúde",
    locale: "pt_BR",
    type: "website",
  },
};

export default function Home() {
  return (
    <main>
      <Header />
      <Hero />
      <EspecialidadesGrid />
      <LaserDay />
      <SobreNos />
      <Consultorio />
      <CTAFinal />
      <Footer />
    </main>
  );
}
