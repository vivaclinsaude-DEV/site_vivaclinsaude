import { defaultClinicDetails } from "../clinic-details";

export function ConsultationNotice({ noticeHours = defaultClinicDetails.portalAppointmentNoticeHours, collapsible = false }: {
  noticeHours?: number;
  collapsible?: boolean;
}) {
  const title = "Informações importantes para sua consulta";
  const deadline = `${noticeHours} ${noticeHours === 1 ? "hora" : "horas"}`;
  const content = <>
    <ul>
      <li><strong>Pontualidade:</strong> Compareça no horário agendado. A tolerância para atrasos é de até <strong>15 minutos</strong>; após esse período, poderá ser necessário reagendar o atendimento.</li>
      <li><strong>Consulta de retorno:</strong> Seu atendimento inclui <strong>1 retorno gratuito em até 30 dias</strong> corridos após a consulta inicial, conforme a necessidade avaliada pelo médico.</li>
      <li><strong>Cancelamento ou remarcação:</strong> Caso precise alterar seu horário, {noticeHours > 0
        ? <>avise com, no mínimo, <strong>{deadline} de antecedência</strong>.</>
        : "avise antes do horário agendado."}</li>
      <li><strong>Faltas no retorno:</strong> {noticeHours > 0
        ? `Se não houver comparecimento ao retorno agendado ou o aviso ocorrer com menos de ${deadline}, o próximo agendamento será considerado uma nova consulta.`
        : "Se não houver comparecimento ao retorno agendado, o próximo agendamento será considerado uma nova consulta."}</li>
      <li><strong>Documentação:</strong> Apresente um documento oficial com foto (RG, CNH ou documento digital equivalente).</li>
      <li><strong>Histórico de saúde:</strong> Se tiver exames recentes, receitas, relatórios médicos ou lista de medicamentos em uso, leve-os para auxiliar na sua avaliação.</li>
    </ul>
    <p>Agradecemos sua compreensão e colaboração para mantermos a qualidade do nosso atendimento.</p>
    <p>Será um prazer receber você! 🤍 <strong>Equipe VivaClin Saúde</strong></p>
  </>;
  return collapsible
    ? <details className="consultation-notice"><summary>📋 {title}</summary>{content}</details>
    : <section className="consultation-notice"><h3>📋 {title}</h3>{content}</section>;
}
