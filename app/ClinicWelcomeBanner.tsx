import Image from "next/image";

export function ClinicWelcomeBanner(_props: { login?: boolean }) {
  return (
    <section className="patient-booking-banner" aria-label="Equipe VivaClin Saúde">
      <div className="patient-banner-copy">
        <h2>Cuidado que começa com escuta.</h2>
        <p>Na VivaClin, você tem espaço para contar o que sente, tirar suas dúvidas e conversar sobre os próximos passos do seu cuidado.</p>
        <p>Agende seu atendimento com a equipe da VivaClin Saúde.</p>
        <p>Rua Sete de Setembro, 863 — Nacional, Contagem/MG.</p>
      </div>
      <figure className="patient-banner-team">
        <Image unoptimized className="patient-booking-photo" src="/vivaclin-medicas-9722.webp" alt="Dras. Juliana e Danielle, da VivaClin" width={365} height={233} fetchPriority="high" />
        <figcaption>
          <div><strong>Juliana Coimbra Mendonça</strong><span>MÉDICA GENERALISTA — CRM-MG 100919.</span><span>Pós-graduação em Dores e Inflamações.</span><b>NÃO ESPECIALISTA.</b></div>
          <div><strong>Danielle Lima da Costa</strong><span>MÉDICA GENERALISTA — CRM-MG 97775.</span><span>Pós-graduação em Gastroenterologia.</span><b>NÃO ESPECIALISTA.</b></div>
        </figcaption>
      </figure>
    </section>
  );
}
