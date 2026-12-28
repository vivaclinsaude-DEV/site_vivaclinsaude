import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de Privacidade do Vivaclin Backup | VivaClin Saúde",
  description: "Como a VivaClin Saúde trata dados pessoais no Vivaclin Backup e usa a API do Google Drive.",
  alternates: { canonical: "/backup/privacidade" },
};

const sections = [
  {
    title: "Controlador e finalidade",
    paragraphs: [
      "A controladora é a Vivaclin Saúde Ltda., CNPJ 61.941.830/0001-08, com endereço institucional na Rua Sete de Setembro, 863, Nacional, Contagem – MG. O canal de privacidade é vivaclinbackup@gmail.com. O Vivaclin Backup é de uso administrativo interno e serve à continuidade operacional, à verificação de integridade e à recuperação de informações em caso de perda ou indisponibilidade.",
    ],
  },
  {
    title: "Dados tratados",
    paragraphs: [
      "As cópias do sistema podem conter dados cadastrais e de contato, informações administrativas e financeiras e dados sensíveis de saúde, incluindo registros clínicos. A integração com o Drive pode consultar dados da conta institucional, como o endereço de e-mail e a cota de armazenamento, e processar os arquivos criptografados e seus metadados, como nome, tamanho e informações de integridade.",
    ],
  },
  {
    title: "Bases legais do tratamento",
    paragraphs: [
      "O backup é uma medida de segurança, continuidade e recuperação dos tratamentos originais. A criação e a guarda das cópias são limitadas ao necessário para essas finalidades, sem finalidade comercial adicional.",
      "A base legal depende da finalidade do tratamento original e da categoria dos dados. Para dados pessoais, aplicam-se as hipóteses do art. 7º da Lei Geral de Proteção de Dados Pessoais (LGPD). Para dados pessoais sensíveis, inclusive dados de saúde, aplicam-se as hipóteses específicas do art. 11. A controladora identifica e documenta a hipótese aplicável a cada operação.",
    ],
  },
  {
    title: "API do Google Drive e uso limitado",
    paragraphs: [
      "A integração usa OAuth com o escopo drive.file, que limita o acesso aos arquivos criados pelo aplicativo ou disponibilizados a ele. A autorização é concedida pela conta institucional e pode ser revogada nas configurações da Conta Google. A revogação interrompe o acesso do aplicativo e o envio automático ao Drive. Cópias já armazenadas seguem as regras de guarda e descarte aplicáveis.",
      "O uso e a eventual transferência de dados recebidos das APIs do Google seguem a Política de Dados de Usuários dos Serviços de API do Google, inclusive suas regras de Uso Limitado, quando aplicáveis. A finalidade é operar o armazenamento, a verificação e a recuperação das cópias. Os dados obtidos pela integração não são vendidos nem usados para publicidade. O acesso humano e o repasse são limitados às situações admitidas pela política do Google e pela legislação aplicável.",
    ],
  },
  {
    title: "Segurança e custódia",
    paragraphs: [
      "As cópias locais são protegidas com criptografia autenticada AES-256-GCM e verificação de integridade SHA-256. A verificação e a recuperação de cópias externas foram testadas com dados fictícios.",
      "O acesso às cópias é restrito às pessoas autorizadas pela controladora, de acordo com suas atribuições.",
    ],
  },
  {
    title: "Armazenamento e retenção",
    paragraphs: [
      "Os critérios de guarda consideram a necessidade de recuperação, a continuidade do atendimento e as obrigações legais e regulatórias. A controladora revisa periodicamente esses critérios. Ao término da necessidade de guarda, as cópias elegíveis seguem procedimento de descarte seguro, respeitadas as obrigações de preservação aplicáveis.",
      "O fluxo previsto para o Google Drive guarda cópias criptografadas em pasta privada da conta institucional. O envio de dados reais está bloqueado enquanto a configuração técnica e a revisão jurídica e de privacidade estiverem pendentes, e depende da autorização definitiva da VivaClin Saúde.",
    ],
  },
  {
    title: "Compartilhamento e transferência internacional",
    paragraphs: [
      "Se o armazenamento externo for ativado, o Google fornecerá a infraestrutura de armazenamento das cópias criptografadas. Antes do envio de dados reais, a controladora avaliará os aspectos jurídicos e contratuais do serviço, incluindo os prestadores envolvidos, os locais de tratamento e as garantias aplicáveis. Se houver transferência internacional, sua autorização dependerá da identificação e documentação do mecanismo aplicável conforme o art. 33 da LGPD e a Resolução CD/ANPD nº 19/2024.",
    ],
  },
  {
    title: "Direitos dos titulares",
    paragraphs: [
      "Nos termos da LGPD, o titular pode solicitar, conforme aplicável, confirmação do tratamento, acesso, correção, informação sobre compartilhamento, portabilidade, anonimização, bloqueio ou eliminação, e revogar o consentimento quando essa for a base legal. A VivaClin Saúde avaliará cada pedido considerando a necessidade de confirmar a identidade do titular e as obrigações legais de guarda.",
    ],
  },
  {
    title: "Incidentes de segurança",
    paragraphs: [
      "O fluxo de resposta prevê conter o incidente, restringir acessos, preservar evidências e avaliar quais dados foram afetados. Se o incidente puder acarretar risco ou dano relevante aos titulares, a controladora comunicará a Autoridade Nacional de Proteção de Dados (ANPD) e os titulares afetados, conforme o art. 48 da LGPD e os critérios e prazos da Resolução CD/ANPD nº 15/2024.",
    ],
  },
];

export default function BackupPrivacyPage() {
  return (
    <article className="max-w-3xl space-y-7 leading-relaxed">
      <header className="space-y-4">
        <Link href="/backup" className="font-semibold text-brand-primary underline underline-offset-4">
          Voltar para Vivaclin Backup
        </Link>
        <h1 className="font-heading text-4xl text-brand-dark sm:text-5xl">Política de Privacidade</h1>
        <p className="text-lg">Esta política descreve o tratamento de dados no Vivaclin Backup. Última atualização em 19 de dezembro de 2026. A controladora revisa esta política periodicamente e sempre que houver mudanças relevantes no tratamento de dados ou nas normas aplicáveis.</p>
      </header>
      {sections.map(({ title, paragraphs }) => (
        <section key={title} className="space-y-3 border-t border-brand-logo/30 pt-6">
          <h2 className="font-heading text-2xl text-brand-dark">{title}</h2>
          {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>
      ))}
      <section className="space-y-3 rounded-2xl border border-brand-logo/30 bg-bg-section p-5 sm:p-7">
        <h2 className="font-heading text-2xl text-brand-dark">Contato institucional</h2>
        <p>
          Para exercer seus direitos, esclarecer dúvidas ou relatar um incidente, escreva para{" "}
          <a href="mailto:vivaclinbackup@gmail.com" className="break-words text-brand-primary underline underline-offset-4">
            vivaclinbackup@gmail.com
          </a>
          . Evite enviar prontuários, senhas ou documentos no primeiro contato.
        </p>
      </section>
    </article>
  );
}
