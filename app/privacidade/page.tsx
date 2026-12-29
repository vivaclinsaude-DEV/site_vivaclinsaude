import type { Metadata } from "next";
import Link from "next/link";
import PrivacyForm from "./PrivacyForm";

export const metadata: Metadata = {
  title: "Canal de Privacidade | Vivaclin Saúde",
  description: "Canal para solicitações relacionadas a dados pessoais e à LGPD.",
};

export default function PrivacyPage() {
  return <main className="privacy-page">
    <header className="privacy-public-header"><Link href="/" className="privacy-brand"><span>V</span><div><b>VIVACLIN</b><small>SAÚDE</small></div></Link><nav><a href="/plano-adequacao-lgpd-vivaclin.pdf" target="_blank" rel="noreferrer">Plano LGPD em PDF</a><Link href="/">Acessar o sistema</Link></nav></header>
    <section className="privacy-intro">
      <div><small>PRIVACIDADE E PROTEÇÃO DE DADOS</small><h1>Seus dados merecem cuidado, transparência e controle.</h1><p>Este canal recebe solicitações relacionadas ao tratamento de dados pessoais pela Vivaclin Saúde e registra cada contato com um protocolo para acompanhamento.</p><div className="privacy-principles"><span><b>Finalidade</b><small>Uso somente para tratar o pedido.</small></span><span><b>Acesso restrito</b><small>Consulta exclusiva do administrador.</small></span><span><b>Rastreabilidade</b><small>Protocolo e andamento registrados.</small></span></div></div>
      <PrivacyForm />
    </section>
    <section className="privacy-notice">
      <article><small>AVISO DE PRIVACIDADE DO CANAL</small><h2>Como tratamos esta solicitação</h2><p>Nome, e-mail, telefone opcional e conteúdo da mensagem são utilizados para confirmar a identidade, localizar registros, analisar o pedido e responder ao titular. O acesso é restrito a pessoas autorizadas e o registro é mantido pelo período necessário para comprovar o atendimento da solicitação e cumprir obrigações legais.</p><p>Pedidos de eliminação, revogação ou portabilidade serão avaliados de acordo com a LGPD e com deveres legais aplicáveis aos registros de saúde. Quando necessário, poderemos solicitar informações adicionais por um canal seguro para confirmar a identidade do solicitante.</p></article>
      <aside><b>Antes de enviar</b><ul><li>Use um e-mail ao qual somente você tenha acesso.</li><li>Não envie senha, laudo, receita ou foto de documento no formulário.</li><li>Não compartilhe o protocolo publicamente.</li><li>Para urgência médica, procure o canal assistencial adequado.</li></ul><a href="/plano-adequacao-lgpd-vivaclin.pdf" target="_blank" rel="noreferrer">Baixar plano de adequação à LGPD →</a></aside>
    </section>
    <footer className="privacy-footer"><span>Vivaclin Saúde • Canal de Privacidade</span><span>Atualizado em 12 de agosto de 2026</span></footer>
  </main>;
}
