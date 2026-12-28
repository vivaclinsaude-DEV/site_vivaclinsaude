import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Vivaclin Backup | VivaClin Saúde",
  description: "Conheça a ferramenta de backup e recuperação de dados de uso exclusivo da VivaClin Saúde.",
  alternates: { canonical: "/backup" },
};

export default function BackupPage() {
  return (
    <article className="max-w-3xl space-y-8 leading-relaxed">
      <header className="space-y-4">
        <h1 className="font-heading text-4xl text-brand-dark sm:text-5xl">Vivaclin Backup</h1>
        <p className="text-lg">
          O Vivaclin Backup é uma ferramenta administrativa de uso exclusivo da VivaClin Saúde.
          Ele protege os dados do sistema e ajuda a clínica a retomar suas operações quando é
          necessário recuperar informações.
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="font-heading text-2xl text-brand-dark">Como funciona</h2>
        <p>
          A ferramenta gera cópias locais programadas, criptografa os arquivos e verifica sua
          integridade. A integração com o Google Drive foi testada com dados fictícios para
          armazenar uma cópia criptografada em espaço privado da conta institucional, verificar
          a cópia remota e recuperá-la quando necessário.
        </p>
        <p>
          O backup local está em operação. O envio de backups reais ao Google Drive depende
          da liberação técnica, da revisão jurídica e de privacidade e da autorização da
          VivaClin Saúde.
        </p>
      </section>
      <section className="space-y-3 rounded-2xl border border-brand-logo/30 bg-bg-section p-5 sm:p-7">
        <h2 className="font-heading text-2xl text-brand-dark">Privacidade e contato</h2>
        <p>A ferramenta é operada pela Vivaclin Saúde Ltda., CNPJ 61.941.830/0001-08, com endereço institucional na Rua Sete de Setembro, 863, Nacional, Contagem – MG.</p>
        <p>
          <Link href="/backup/privacidade" className="font-semibold text-brand-primary underline underline-offset-4">
            Política de Privacidade do Vivaclin Backup
          </Link>
        </p>
        <p>
          <a href="mailto:vivaclinbackup@gmail.com" className="break-words text-brand-primary underline underline-offset-4">
            vivaclinbackup@gmail.com
          </a>
        </p>
      </section>
    </article>
  );
}
