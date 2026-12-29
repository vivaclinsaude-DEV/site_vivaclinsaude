"use client";

import { useMemo, useState } from "react";
import { APP_RELEASE, APP_REVISION, releaseVersionSequence } from "./release-version";

type ManualDestination =
  | "Painel Vivaclin"
  | "Fila de Atendimento"
  | "Prontuários"
  | "Agenda do Dia"
  | "Check-in"
  | "Confirmar Presença"
  | "Retornos"
  | "Histórico"
  | "Consultas"
  | "Pacientes"
  | "Financeiro"
  | "Procedimentos e Exames"
  | "Almoxarifado"
  | "Estoque de Materiais"
  | "Mapa de Carga"
  | "Pendências de Pagamento"
  | "Bloquear Agenda"
  | "Configurações"
  | "Estatísticas de Marketing"
  | "Usuários"
  | "Auditoria";

type ManualSection = {
  id: string;
  category: "Primeiros passos" | "Atendimento" | "Gestão" | "Administração";
  title: string;
  summary: string;
  destination?: ManualDestination;
  audience: string;
  steps: string[];
  notes?: string[];
};

const manualSections: ManualSection[] = [
  {
    id: "acesso",
    category: "Primeiros passos",
    title: "Acesso, senha e navegação",
    summary: "Entrada no sistema, troca da senha provisória, menu lateral e navegação conforme o perfil.",
    audience: "Todos os perfis",
    steps: [
      "Acesse o sistema com o e-mail cadastrado e a senha fornecida pela administração.",
      "No primeiro acesso, crie uma senha pessoal quando o sistema solicitar a troca da senha provisória.",
      "Use o menu lateral para abrir os módulos liberados para o seu perfil.",
      "Administrador, Gerente e Usuário podem usar a pesquisa superior para localizar rapidamente paciente ou consulta.",
      "O perfil Profissional inicia na Fila de Atendimento e pesquisa apenas dentro da Fila, de Prontuários ou de Pacientes, quando este último módulo estiver autorizado.",
      "O perfil Marketing inicia em Estatísticas de Marketing e visualiza somente totais e percentuais das origens dos pacientes, sem dados pessoais, clínicos, financeiros ou de agenda.",
      "Na prévia privada, escolha Entrar como Médico Administrador para reproduzir o perfil em que ocorreu o erro de abertura do prontuário, ou Entrar como Médico para validar o fluxo profissional; esses atalhos não existem em produção.",
      "Ao terminar, clique no ícone de saída ao lado do seu nome.",
      "Após trocar a senha, o sistema encerra as sessões anteriores e cria uma nova sessão protegida neste dispositivo.",
    ],
    notes: ["A senha é pessoal e não deve ser compartilhada.", "Tentativas excessivas de login são temporariamente bloqueadas.", "Se esquecer a senha, o usuário deve solicitar ao Administrador uma nova senha provisória; não existe recuperação automática por e-mail.", "Na prévia privada, os botões Entrar como Administrador e Ver painel de Marketing permitem testar os dois perfis sem senha; essa facilidade não funciona em produção e a sessão de homologação expira em uma hora.", "A revisão 339 disponibiliza esses perfis também no ambiente local de homologação e recupera os profissionais essenciais quando a base de teste está vazia ou incompleta; os dados de produção não são alterados.", "A revisão 321 reforça a validação da origem das gravações, os limites de requisição, os cookies e os cabeçalhos de segurança.", "A revisão 324 restaura a entrega administrativa da senha provisória, sem envio ao e-mail do usuário.", "A revisão 325 inclui a migração de privilégios explícitos do Supabase para o serviço protegido, sem liberar as tabelas de autenticação aos clientes.", "A revisão 326 permite executar essa migração mesmo quando tabelas opcionais ainda não existem no banco.", "A revisão 327 identifica o conjunto atualizado como versão 3.2 e disponibiliza a migração corrigida para esta versão.", "A revisão 328 atualiza bancos antigos para aceitar o perfil Marketing no cadastro de usuários.", "O perfil Marketing permanece sem acesso ao Manual do Sistema.", "O canal de privacidade continua disponível pelo endereço /privacidade e, para o Administrador, em Configurações.", "Menus não autorizados permanecem ocultos e o servidor também impede alterações fora do perfil atual.", "Usuários inativos não acessam busca, notificações nem módulos."],
  },
  {
    id: "painel",
    category: "Primeiros passos",
    title: "Painel Vivaclin",
    summary: "Visão inicial das consultas, fila, atendimentos, valores e alertas operacionais.",
    destination: "Painel Vivaclin",
    audience: "Conforme o perfil",
    steps: [
      "Confira as consultas do dia e os pacientes que aguardam atendimento.",
      "Acompanhe valores agendados, recebidos e pendentes nos indicadores.",
      "Use os atalhos para cadastrar paciente, fazer check-in, bloquear agenda ou abrir o Financeiro.",
      "Clique nos indicadores e alertas para abrir o módulo correspondente.",
    ],
  },
  {
    id: "pacientes",
    category: "Atendimento",
    title: "Cadastro de pacientes",
    summary: "Cadastro, edição, busca, dados pessoais, endereço, responsável e histórico.",
    destination: "Pacientes",
    audience: "Recepção, Gerente, Administrador e profissionais autorizados",
    steps: [
      "Use Buscar ou escolha uma sugestão para exibir o paciente selecionado.",
      "Clique em Pacientes e depois em Novo paciente.",
      "Informe o nome completo, único campo obrigatório, e preencha os demais dados disponíveis.",
      "Preencha os dados disponíveis, incluindo sexo, estado civil e convênio.",
      "No campo Como conheceu a clínica?, selecione uma das opções ativas definidas pelo Administrador nas Configurações.",
      "No primeiro cadastro pelo Portal do Paciente, o próprio paciente também escolhe uma origem ativa antes de concluir seu acesso.",
      "Salve o cadastro e use a busca por nome, CPF ou telefone para localizá-lo.",
      "Selecione o paciente e clique em Nova consulta. O agendamento abre com o paciente e seu convênio ativo, que pode ser alterado.",
    ],
    notes: ["Evite cadastros duplicados: pesquise o paciente antes de criar um novo registro.", "O sistema apresenta a idade atual a partir da data de nascimento.", "Ao salvar, aguarde a confirmação. Se houver oscilação de conexão, o sistema repete a gravação automaticamente até três vezes sem duplicar o cadastro. Se a conexão continuar indisponível, o formulário permanece preenchido para uma nova tentativa."],
  },
  {
    id: "consultas",
    category: "Atendimento",
    title: "Agendamento e gestão de consultas",
    summary: "Nova consulta, edição, cancelamento, remarcação, exclusão e regras de disponibilidade.",
    destination: "Consultas",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Na tela inicial, escolha Portal Vivaclin para o acesso dos funcionários ou Portal do Paciente para o acesso por CPF e senha.",
      "O paciente entra com CPF e senha. No primeiro acesso ou na primeira consulta, usa Cadastre-se para informar dados pessoais, contato, endereço e criar uma senha.",
      "Quando o CPF já existir na Vivaclin, o portal confirma nome, nascimento e telefone ou e-mail antes de ativar o acesso, protegendo o cadastro contra uso indevido.",
      "Após entrar, o paciente visualiza somente o resumo de sua última consulta. Prontuários e dados clínicos não são apresentados no portal.",
      "Depois que o paciente escolhe a especialidade e o profissional, o portal compara a escolha com a última consulta finalizada e com o prazo de 30 dias.",
      "A escolha é classificada automaticamente como Retorno quando corresponder ao mesmo profissional e especialidade dentro do prazo; nos demais casos, será Nova consulta.",
      "O cliente escolhe o tipo de atendimento: Particular ou Convênio. Ao selecionar Convênio, o sistema apresenta somente os convênios ativos cadastrados em Configurações.",
      "Antes de confirmar, o portal apresenta o valor estimado da consulta particular ou de outros convênios. Para o IPSM, nenhum valor é exibido ao paciente, pois o pagamento é realizado diretamente pelo convênio.",
      "Após a gravação, o sistema exibe o protocolo e envia por e-mail a especialidade, o profissional, a data, o horário, o tipo de atendimento, o convênio e o valor quando este puder ser mostrado.",
      "Na agenda interna, confira a coluna Atendimento / Convênio para visualizar a escolha feita pelo cliente.",
      "Clique em Nova consulta ou abra o módulo Consultas.",
      "Selecione paciente, especialidade, profissional, data, horário, convênio, tipo e modalidade.",
      "Confira o valor calculado e salve o agendamento.",
      "O perfil Usuário/Recepção pode agendar atendimentos sem duplicidade de paciente, data e especialidade e sem sobreposição de horários.",
      "Para editar ou remarcar, localize a consulta e use a ação correspondente.",
      "Ao cancelar ou remarcar, informe se a iniciativa foi da Clínica ou do Paciente.",
      "Em uma consulta finalizada, o Master pode usar Corrigir médico responsável, selecionar o médico e registrar o motivo. O prontuário e as assinaturas preservam a autoria original.",
      "Exclua somente consultas que ainda não estejam em atendimento nem finalizadas.",
    ],
    notes: ["O Portal do Paciente não concede acesso ao sistema interno, prontuários ou dados de outros pacientes.", "CPF e senha são obrigatórios; tentativas excessivas são temporariamente bloqueadas.", "Se o envio do e-mail falhar, a consulta permanece agendada e a tela orienta o cliente a guardar o protocolo.", "A permissão de agendamento interno segue o perfil de segurança: Administrador, Gerente e Usuário/Recepção podem marcar; o perfil Profissional permanece restrito ao próprio fluxo clínico.", "Atendimentos da mesma especialidade e data e conflitos de horário são bloqueados. Consultas canceladas, anuladas ou com falta não impedem nova marcação.", "Consultas em atendimento ou finalizadas permanecem protegidas contra edição, cancelamento ou exclusão pela recepção.", "Cancelamentos e remarcações ficam registrados para fins estatísticos."],
  },
  {
    id: "confirmar-presenca",
    category: "Atendimento",
    title: "Confirmar Presença",
    summary: "Confirmação antecipada, desmarcação identificada e remarcação antes da chegada.",
    destination: "Confirmar Presença",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Abra Confirmar Presença e filtre por paciente, período ou profissional.",
      "Localize a consulta agendada e clique em Confirmar presença.",
      "Após a confirmação, o status correto será Aguardando Chegar.",
      "Para desmarcar, clique em Desmarcar consulta e informe se o pedido foi do paciente ou da clínica; o horário ficará livre e a consulta poderá ser marcada novamente.",
      "Para alterar a data ou o horário, clique em Remarcar, faça a alteração e informe quem solicitou.",
    ],
  },
  {
    id: "checkin",
    category: "Atendimento",
    title: "Check-in e forma de pagamento",
    summary: "Registro da chegada, seleção do pagamento e envio do paciente para a fila.",
    destination: "Check-in",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Abra Check-in e localize o paciente já confirmado.",
      "Selecione a forma de pagamento na coluna própria.",
      "Use Check-in sem pagamento quando a quitação ocorrer depois.",
      "Use Confirmar pagamento para registrar simultaneamente a chegada e o recebimento.",
      "Se o paciente não comparecer, use Marcar falta; a consulta será mantida no histórico e contabilizada nas estatísticas, mas o horário ficará livre para novo agendamento.",
      "Após a gravação, o paciente passa para Aguardando Atendimento na fila.",
    ],
    notes: ["Consultas faturadas seguem a regra financeira do convênio.", "O sistema só confirma o check-in depois de gravar a alteração.", "Depois de iniciado ou finalizado o atendimento, o status gravado na consulta prevalece e o paciente não retorna indevidamente para o Check-in. Registros antigos com divergência são reconciliados automaticamente ao carregar o sistema."],
  },
  {
    id: "fila",
    category: "Atendimento",
    title: "Fila de Atendimento",
    summary: "Acompanhamento da jornada do paciente e filtros por médico, especialidade e status.",
    destination: "Fila de Atendimento",
    audience: "Recepção, Gerente, Administrador e Profissional",
    steps: [
      "Selecione o período da fila e, se autorizado, filtre por médico ou especialidade.",
      "Administradores podem desmarcar pelo menu Mais opções, inclusive quando a consulta está aguardando atendimento ou em atendimento.",
      "Use os contadores para ver Aguardando Chegar, Aguardando Atendimento, Em atendimento, Atendido ou Faltou.",
      "Profissionais visualizam somente os pacientes vinculados à própria agenda.",
      "O médico responsável clica em Iniciar atendimento quando o paciente está Aguardando Atendimento; após a confirmação no banco, o sistema abre automaticamente o prontuário.",
      "O status Atendido só aparece depois da finalização pelo profissional.",
    ],
    notes: ["Fluxo: Confirmada → Aguardando Chegar → Aguardando Atendimento → Em atendimento → Atendido.", "A revisão 338 recupera a identificação médica em cadastros antigos incompletos e mantém o atendimento restrito ao profissional responsável."],
  },
  {
    id: "prontuarios",
    category: "Atendimento",
    title: "Prontuários e evoluções",
    summary: "Registro clínico, evolução, prescrição médica, finalização e impressão seletiva.",
    destination: "Prontuários",
    audience: "Médicos, psicólogos e profissionais com escopo clínico autorizado",
    steps: [
      "Abra Prontuários e localize o paciente vinculado ao atendimento.",
      "Ao clicar em Abrir prontuário a partir da Agenda do Dia, Confirmar Presença, Check-in, Fila de Atendimento ou Histórico, o sistema abre diretamente somente o prontuário do paciente selecionado, sem apresentar atalhos para outros pacientes.",
      "Na versão 3.5, cada módulo é aberto em uma tela isolada. Ao sair do prontuário, nenhuma lista ou atalho clínico permanece visível na Fila, Agenda, Check-in, Confirmar Presença, Retornos ou Histórico.",
      "Na revisão 352, a abertura do prontuário substitui integralmente a lista anterior. No perfil Administrador/Médico, a tela aberta exibe somente o paciente selecionado e seu próprio histórico clínico.",
      "Na revisão 356, a impressão da Prescrição só é iniciada depois que o receituário estiver montado, evitando página em branco. A identificação do profissional fica alinhada à esquerda.",
      "Na revisão 357, o médico pode escolher a Data da prescrição antes de salvar. A data escolhida aparece no histórico e na impressão; a data e a hora reais do registro permanecem preservadas para auditoria.",
      "Na revisão 358, cada receita salva apresenta Imprimir com data e Imprimir sem data. A impressão sem data apenas oculta o campo no papel e não modifica o prontuário nem a auditoria.",
      "Na revisão 355, a Prescrição permite escolher Receita comum ou Medicamento controlado. Quando a opção controlada é selecionada, o endereço cadastrado do paciente é gravado na receita e impresso abaixo do CPF.",
      "Na identificação superior do prontuário aberto, o título Paciente aparece antes do nome e dos dados cadastrais da pessoa selecionada.",
      "Inicie o atendimento quando o paciente estiver Aguardando Atendimento.",
      "Confirme que o número do CRM está preenchido em Configurações > Cadastro de profissionais; sem esse dado, o prontuário fica somente para leitura.",
      "Registre a evolução usando os recursos de formatação disponíveis.",
      "Em qualquer status da consulta, o médico com CRM cadastrado pode abrir o prontuário, clicar no ícone Rx e criar uma nova prescrição. Inclua o primeiro medicamento e, quando houver outro, use Adicionar outro medicamento à mesma prescrição.",
      "Na área Especialidade no cabeçalho, cadastre uma especialidade de uso do próprio médico ou selecione uma opção já cadastrada. A opção escolhida será gravada na receita e reutilizável em prescrições futuras.",
      "Em Tipo de prescrição, escolha Comum ou Medicamento controlado. Para medicamento controlado, confira o endereço exibido; se estiver ausente, atualize o cadastro do paciente antes de salvar.",
      "Na lista de prescrições desta consulta, clique em Imprimir para gerar o documento A4. O cabeçalho apresenta o nome completo do profissional, CRM, Especialidade de Atuação e telefone da clínica, além da marca Vivaclin e dos dados do paciente. O rodapé exibe o endereço da clínica, sem bloco de assinatura nominal.",
      "Para unificar receitas já salvas, marque duas ou mais prescrições, confira os medicamentos selecionados e clique em Reunir em nova receita. O sistema cria uma nova prescrição consolidada e preserva as receitas originais.",
      "O médico atual pode consultar o histórico de prescrições do paciente e usar medicamentos de uma receita anterior como base para uma nova prescrição, mesmo quando o documento original foi emitido por outro médico.",
      "Prescrições anteriores não podem ser alteradas nem apagadas. Se houver necessidade de correção, o médico deverá criar uma nova prescrição, mantendo o documento original para consulta e auditoria.",
      "Quando houver procedimento, exame ou medicação, clique no ícone P/E, informe os itens, quantidades e valores e envie à Enfermagem.",
      "Após concluir o registro clínico, clique em Salvar e finalizar atendimento; o sistema grava a evolução e finaliza a consulta na mesma operação.",
      "Para imprimir, marque apenas as evoluções desejadas e clique em Imprimir.",
    ],
    notes: [
      "O perfil Usuário não possui acesso a prontuários.",
      "Médicos e psicólogos acessam conforme o cadastro; profissionais restritos veem somente seus registros autorizados.",
      "Para médicos, o número do CRM é obrigatório no cadastro profissional antes de registrar, corrigir ou salvar qualquer evolução.",
      "Na revisão 340, a prescrição médica passou a ser aberta exclusivamente pelo ícone Rx da barra de ferramentas do prontuário, sem um botão separado acima dos dados do paciente.",
      "Na revisão 341, vários medicamentos da mesma consulta podem ser reunidos antes do salvamento; todos são gravados e impressos em uma única prescrição.",
      "Na revisão 342, duas ou mais prescrições existentes podem ser selecionadas e seus medicamentos reunidos em uma nova receita, sem alterar os documentos originais.",
      "Na revisão 343, o cabeçalho do receituário impresso foi alinhado ao padrão visual da clínica, com médico e registro profissional à esquerda, marca Vivaclin à direita e dados do paciente logo abaixo.",
      "Na revisão 354, cada médico passou a manter seu próprio cadastro de especialidades dentro da Prescrição e deve selecionar a opção que será impressa em cada nova receita.",
      "Na revisão 355, receitas de medicamento controlado imprimem o endereço do paciente logo abaixo do CPF; receitas comuns mantêm o layout anterior.",
      "Na revisão 356, o receituário aguarda a renderização completa antes de chamar a impressão e mantém o bloco do profissional alinhado à esquerda.",
      "Na revisão 357, a data clínica da receita é editável somente na nova prescrição; receitas anteriores continuam imutáveis.",
      "Na revisão 358, a opção Imprimir sem data é uma preferência temporária de impressão; a data registrada continua visível no histórico interno.",
      "Na revisão 345, qualquer médico com CRM cadastrado pode criar uma nova prescrição em qualquer status da consulta e reutilizar medicamentos do histórico do paciente.",
      "Prescrições já emitidas permanecem imutáveis e não podem ser apagadas; o médico nunca altera uma receita de outro profissional.",
      "A impressão desta versão é uma prescrição clínica comum; receituários sujeitos a controle especial continuam dependendo do fluxo e dos documentos legalmente exigidos.",
      "Não é necessário sair, reabrir ou editar novamente o prontuário para finalizar o paciente.",
      "Atendimentos finalizados têm prioridade sobre registros antigos duplicados e não retornam a Confirmar Presença nem ao Check-in.",
      "A edição de registros clínicos segue as permissões definidas no sistema e toda alteração autorizada permanece registrada na auditoria.",
      "Evoluções registradas por outros médicos ficam disponíveis somente para leitura.",
    ],
  },
  {
    id: "agenda-dia",
    category: "Gestão",
    title: "Agenda do Dia",
    summary: "Calendário, profissionais, horários, filtros e bloqueio ou desbloqueio em lote.",
    destination: "Agenda do Dia",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Clique em Editar na linha da consulta para abrir o formulário com os dados daquele agendamento.",
      "Selecione o profissional e a data desejada.",
      "Para uma visão consolidada, escolha Todos os profissionais; o sistema listará as consultas de todos os profissionais ativos no dia ou período selecionado.",
      "Use os indicadores para filtrar consultas, horários livres, intervalos bloqueados ou bloqueios ativos.",
      "Na aba Consulta por período, filtre os registros por paciente, datas, status e Atendimento / Convênio; os filtros podem ser usados em conjunto.",
      "Em Atendimento / Convênio, escolha Particular, Todos os convênios ou um convênio específico cadastrado nas consultas.",
      "Marque as caixas dos horários livres ou bloqueados que deseja alterar.",
      "Use Selecionar todos os horários visíveis quando necessário.",
      "Clique em Bloquear/desbloquear agenda e confira o resultado gravado.",
      "Nas consultas agendadas, use Marcar falta quando o paciente não comparecer; a Agenda do Dia não oferece exclusão de consulta.",
    ],
    notes: ["A agenda mostra uma única linha no horário inicial de cada consulta; os minutos internos do atendimento não aparecem como horários ocupados adicionais.", "Consultas e retornos ocupam suas durações próprias; o próximo horário livre começa no término real do atendimento anterior.", "Na visão Todos os profissionais, bloqueios, desbloqueios e horários livres ficam desabilitados; selecione um profissional específico para essas operações.", "Registros antigos sem convênio, modalidade, tipo ou valor são completados apenas para exibição, sem apagar os dados já cadastrados.", "Consultas agendadas e períodos indisponíveis não podem ser selecionados para bloqueio.", "Marcar falta preserva o registro no histórico e libera imediatamente o horário da agenda."],
  },
  {
    id: "bloqueios",
    category: "Gestão",
    title: "Bloquear e desbloquear agenda",
    summary: "Bloqueios integrais, por período, recorrentes e desbloqueios seletivos.",
    destination: "Bloquear Agenda",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Escolha o profissional e o tipo de bloqueio: dia inteiro ou intervalo de horário.",
      "Informe datas, horários, repetição, fuso e motivo.",
      "Confira o resumo dos horários afetados e salve o bloqueio.",
      "Para liberar, abra o histórico do bloqueio e escolha desbloqueio completo, período, dia, faixa ou horário específico.",
      "Informe o motivo do desbloqueio e confirme.",
    ],
    notes: ["Os horários bloqueados seguem os intervalos configurados para as especialidades do profissional.", "O desbloqueio parcial preserva os demais dias e horários do bloqueio original.", "A auditoria registra responsável, data, horário, motivo e intervalos alterados."],
  },
  {
    id: "retornos",
    category: "Gestão",
    title: "Retornos",
    summary: "Controle dos retornos gratuitos elegíveis dentro do prazo configurado.",
    destination: "Retornos",
    audience: "Recepção, Gerente e Administrador",
    steps: [
      "Abra Retornos e pesquise o paciente ou profissional.",
      "Em Agendar retorno, escolha a data e o horário do dia seguinte à consulta até o 30º dia, contando o dia da consulta como o primeiro. O sistema mantém o profissional e a especialidade e exibe valor zero. Use Marcar nova consulta para escolher outro profissional ou especialidade.",
      "Confira a consulta de origem e o prazo de elegibilidade.",
      "Clique em Agendar retorno para abrir o formulário já identificado como retorno.",
      "Mantenha o mesmo profissional e a mesma especialidade da consulta de origem.",
      "Salve o retorno com valor de R$ 0,00 quando elegível.",
    ],
    notes: ["A regra padrão considera até 30 dias após a consulta finalizada e apenas um retorno utilizado."],
  },
  {
    id: "historico",
    category: "Gestão",
    title: "Histórico de atendimentos",
    summary: "Pesquisa por paciente, profissional, especialidade, período e nova consulta.",
    destination: "Histórico",
    audience: "Conforme o perfil",
    steps: [
      "Pesquise por nome, CPF, telefone, convênio ou tipo de consulta.",
      "Aplique filtros de data, profissional e especialidade.",
      "Alterne entre Consultas realizadas e Todos os registros.",
      "Selecione o paciente desejado e use Nova consulta para reaproveitar a identificação.",
    ],
  },
  {
    id: "financeiro",
    category: "Gestão",
    title: "Financeiro e pendências",
    summary: "Recebimentos, formas de pagamento, repasses e fechamento de convênios.",
    destination: "Financeiro",
    audience: "Administrador e Gerente no Financeiro; Recepção nas Pendências de Pagamento",
    steps: [
      "Confira consultas pagas, valores pendentes e repasses aos profissionais. Registrar pagamento salva o total pago na competência por profissional e especialidade, substituindo o valor anterior.",
      "No Financeiro, use as abas Visão geral, Notas fiscais, Produção médica, Repasses, Pendências, Convênios, Histórico de convênios, Consultas externas e Movimentações.",
      "Em Notas fiscais, selecione a data de atendimento e o emitente (clínica ou uma das médicas para consultas externas). Gere o relatório, confira nome, CPF, endereço com CEP e valor; baixe em Excel ou imprima/salve em PDF. Confira pendências antes de encaminhar à contabilidade.",
      "Agende com o convênio Consultas Externas ou selecione Fácil Consulta e a classificação Externa para a Dra. Juliana ou Dra. Danielle. A classificação Clínica mantém o fluxo financeiro normal. Siga confirmação, check-in, atendimento e finalização. Ao confirmar o check-in com a forma de pagamento e o valor recebido, o sistema lança o recebimento automaticamente na aba Consultas externas do Financeiro. Se a consulta foi finalizada sem pagamento, confirme pela pendência nessa mesma aba.",
      "Em Demonstrativo societário, escolha a competência. Use a aba Lançamentos para registrar receitas externas, despesas e aportes. Identifique o sócio em cada aporte e salve os valores da competência.",
      "Na aba Fluxo de caixa, filtre os indicadores por grupo. Na aba Lançamentos, filtre por descrição, período, tipo e sócio do aporte. Na aba Demonstrativo, confira o rateio e os repasses por sócio.",
      "Confira os 15% de Juber e Alexandre sobre as consultas recebidas. A clínica reserva os 30% para as despesas e libera o repasse até o saldo da competência.",
      "A tabela mostra o repasse disponível, o valor retido e a parcela do resultado após os repasses. Os aportes reforçam o saldo de caixa.",
      "Abra Relatório médico de produção e escolha Dia, Mês, Ano ou Período; use os filtros de profissional e atendimento/convênio quando necessário.",
      "Confira os totais de atendimentos finalizados, produção bruta, valores recebidos e pendentes; depois imprima, salve em PDF ou exporte em CSV.",
      "Em Pendências de Pagamento, selecione a forma correta e registre a quitação.",
      "Em Financeiro → Convênios, confira o convênio, os itens e o valor da competência anterior. Gere a fatura e registre o pagamento após receber da empresa.",
      "Para reimprimir, selecione o convênio e a competência em Convênios e use Imprimir / salvar PDF. A data de emissão, os itens e o valor original ficam gravados.",
      "Confira as baixas anteriores e as faturas legadas com os comprovantes. Se os itens mudarem após a emissão, a baixa exige conciliação pela gestão.",
      "Use o histórico mensal para acompanhar consultas e valores por competência.",
      "Na Recepção, use Pendências de Pagamento para emitir a nota da alta, receber o valor ou enviar os itens ao faturamento do convênio.",
      "Confira as regras de preços, taxas e repasses antes do fechamento.",
    ],
    notes: ["Sindi-Asseio e os demais convênios marcados como faturamento mensal são controlados por fatura e não como pendência individual.", "O relatório médico considera somente atendimentos finalizados e apresenta resultado zerado quando não houver produção no período selecionado.", "A revisão 359 acrescenta o relatório de produção médica por dia, mês, ano e período personalizado, com identificação do médico, especialidade, paciente, CPF, convênio, situação financeira e valor.", "A impressão A4 vertical mostra o número da página e o período à esquerda, com as duas datas, e identifica o médico em caixa alta, com CRM e CPF. Cada paciente recebe um número de registro permanente, inclusive os cadastros anteriores. O relatório exibe esse número na tela, na impressão e no CSV. A tabela inclui registro do paciente, convênio, procedimento, quantidade e valor de repasse. Após a lista, aparecem o total de pacientes e o valor total. No fim da página ficam a emissão, o espaço para carimbo e assinatura, o endereço e o telefone da clínica."],
  },
  {
    id: "procedimentos-exames",
    category: "Gestão",
    title: "Procedimentos e Exames",
    summary: "Módulo clínico independente para pedidos, materiais, execução, consumo e faturamento.",
    destination: "Procedimentos e Exames",
    audience: "Médicos, Recepção, Auxiliar de Enfermagem, Farmácia, Gerente e Administrador",
    steps: [
      "No prontuário, o médico usa P/E para registrar procedimento, exame ou medicação com quantidade e valor.",
      "Com pedido médico externo, a Recepção registra os itens, recebe ou fatura, emite a nota e encaminha à Enfermagem.",
      "A Enfermagem abre Procedimentos e Exames, seleciona os materiais necessários e solicita a liberação à Farmácia.",
      "A Farmácia confere o saldo e libera ou recusa os materiais dentro do próprio pedido clínico.",
      "Depois da execução, a Enfermagem informa a quantidade efetivamente utilizada; o excedente retorna ao estoque.",
      "Na alta, a Recepção emite a nota com consulta, procedimentos, exames e medicações e conclui o recebimento ou o faturamento do convênio.",
    ],
    notes: ["Pedidos clínicos exibem somente materiais vinculados à Farmácia.", "O Almoxarifado não acessa prontuários nem pedidos clínicos; ele controla materiais e patrimônio.", "Toda solicitação, liberação, utilização e cobrança permanece identificada pelo login."],
  },
  {
    id: "estoque-materiais",
    category: "Gestão",
    title: "Farmácia e Almoxarifado - Estoque de Materiais",
    summary: "Cadastro e controle valorizado com saldos, movimentações, requisições e reposição separados por setor.",
    destination: "Estoque de Materiais",
    audience: "Farmácia, Almoxarifado, Gerente e Administrador",
    steps: [
      "Abra Estoque de Materiais e selecione Farmácia, Almoxarifado ou Todos, conforme a permissão do seu perfil.",
      "Cadastre cada item com setor responsável obrigatório, código único, descrição, categoria, unidade, fornecedor, lote, validade e localização.",
      "Para um item da Farmácia classificado como Medicamento, marque Medicamento gratuito quando ele não puder gerar cobrança ao paciente. O sistema zera o valor de venda, mantém o custo de aquisição e identifica o item na listagem.",
      "Use os controles separados Estoque padrão e Medicamentos gratuitos. Cada área possui métricas, alertas de reposição, listagem e histórico financeiro próprios.",
      "Informe obrigatoriamente o valor de compra e o valor de venda; o sistema calcula margem e valor total do saldo.",
      "Defina o estoque mínimo para receber alertas e uma sugestão de compra específica daquele setor.",
      "Registre entradas, saídas e ajustes com quantidade, custo unitário, destino, responsável e documento de referência.",
      "Quando houver nova compra de um item já cadastrado, use Repor ou informe novamente o mesmo código e a quantidade comprada; o sistema soma ao saldo existente, preserva o cadastro original e registra somente uma entrada de reposição.",
      "Quando o valor de compra ou venda mudar, clique em Ajustar preços, informe os novos valores e descreva obrigatoriamente o motivo da alteração.",
      "Confira no Histórico de ajustes o valor anterior, o novo valor, o saldo existente, o responsável e os impactos calculados no custo e na venda potencial do estoque.",
      "Para excluir um material cadastrado incorretamente ou em duplicidade, zere primeiro o saldo, encerre os pedidos em aberto e confirme Excluir na lista.",
      "A Farmácia visualiza apenas seu estoque; o Almoxarifado visualiza apenas o próprio estoque; Gerência e Administração podem consultar os dois.",
      "Use Requisições internas sem misturar, no mesmo pedido, itens pertencentes a setores diferentes.",
      "A Gerência ou a Administração pode reclassificar o setor responsável diretamente na lista de materiais.",
    ],
    notes: ["Farmácia e Almoxarifado permanecem separados nos cadastros, saldos, movimentações, pedidos e relatórios.", "A reposição utiliza custo médio ponderado quando ainda existe saldo do item.", "Ajustes de preço e da condição gratuito/cobrado não apagam o valor anterior e geram uma trilha financeira vinculada ao usuário.", "Medicamentos gratuitos mantêm custo e saldo para controle, mas não compõem o valor potencial de venda e não são tratados como cadastro sem preço de venda.", "Excluir o cadastro não apaga movimentações, ajustes de preço e auditorias anteriores; materiais com saldo ou pedido aberto não podem ser excluídos.", "O preço de venda não pode ser inferior ao custo, exceto quando o medicamento estiver formalmente marcado como gratuito.", "Registros antigos continuam disponíveis e podem ser reclassificados pela Gerência ou Administração."],
  },
  {
    id: "mapa-carga",
    category: "Gestão",
    title: "Almoxarifado - Mapa de Carga",
    summary: "Controle separado dos móveis e equipamentos patrimoniados da clínica.",
    destination: "Mapa de Carga",
    audience: "Almoxarifado, Gerente e Administrador",
    steps: [
      "Abra Almoxarifado e selecione Mapa de Carga.",
      "Cadastre o número patrimonial, descrição, categoria, marca, modelo, série, data e valor de aquisição.",
      "Vincule cada bem à localização física e ao responsável pela carga.",
      "Atualize o estado de conservação para Ótimo, Bom, Regular ou Inservível.",
      "Use Em manutenção quando o bem estiver temporariamente indisponível e Baixado somente no encerramento do ciclo patrimonial.",
      "Use Excluir somente para cadastro incorreto ou duplicado e confirme a operação; para desfazimento patrimonial normal, mantenha o registro como Baixado.",
      "Imprima o relatório para conferência física por setor e responsável.",
    ],
    notes: ["Mapa de Carga é independente do Estoque de Materiais.", "A baixa preserva o registro e retira o bem do total patrimonial ativo.", "A exclusão confirmada fica registrada na Auditoria de Estoque e Almoxarifado.", "Móveis clínicos e administrativos devem receber número de patrimônio."],
  },
  {
    id: "marketing",
    category: "Gestão",
    title: "Perfil e estatísticas de Marketing",
    summary: "Indicadores agregados de captação, especialidades, comparecimento, faltas e desmarcações.",
    destination: "Estatísticas de Marketing",
    audience: "Marketing, Gerente e Administrador",
    steps: [
      "O Administrador abre Usuários, cadastra ou edita a pessoa e escolhe o perfil Marketing.",
      "Ao entrar, o usuário de Marketing é direcionado diretamente para Estatísticas de Marketing.",
      "Confira pacientes cadastrados, origem informada, não informada, principal canal e a distribuição por origem.",
      "Analise, para cada especialidade, o total de marcações, comparecimentos, faltas, desmarcações, atendimentos em aberto, retornos, particulares e convênios.",
      "Use as taxas de comparecimento, ausência e cancelamento para avaliar campanhas, lembretes e ações de relacionamento.",
      "Em Período do relatório, escolha Todo o histórico, Por dia, Por mês, Por ano ou Período personalizado e clique em Aplicar período.",
      "No filtro Origem — Como conheceu a clínica, escolha Todas as origens ou um canal específico cadastrado pela clínica e clique em Aplicar filtros.",
      "Use Exportar CSV para baixar somente os totais consolidados do período e da origem selecionados.",
      "Use Imprimir relatório quando precisar apresentar os indicadores.",
      "Para alterar as opções disponíveis, solicite ao Administrador que abra Configurações › Como conheceu a clínica?.",
    ],
    notes: ["O perfil Marketing não acessa nomes, CPF, telefone, prontuários, agenda individual, financeiro, usuários, configurações ou o Manual do Sistema.", "O servidor envia ao perfil somente totais e percentuais agregados e bloqueia qualquer tentativa de alteração.", "As estatísticas são atualizadas automaticamente quando um cadastro, comparecimento, falta ou desmarcação é registrado.", "A revisão 337 corrige a compatibilidade de tipagem deste módulo com a compilação da Vercel, sem alterar pacientes, consultas ou indicadores."],
  },
  {
    id: "configuracoes",
    category: "Administração",
    title: "Configurações gerais",
    summary: "Especialidades, convênios, horários, origem dos pacientes, preços, pagamentos, profissionais e repasses.",
    destination: "Configurações",
    audience: "Administrador",
    steps: [
      "Abra Configurações e selecione a categoria desejada.",
      "Cadastre ou atualize profissionais e vincule corretamente categoria, especialidades e e-mail.",
      "Defina início, término, duração da consulta e duração do retorno para cada especialidade.",
      "Ative somente especialidades, convênios, tipos, modalidades e formas de pagamento em uso.",
      "Abra Como conheceu a clínica? para adicionar, editar, ativar ou inativar as opções exibidas no cadastro do paciente.",
      "Em Convênios, informe o nome e escolha Pagamento na recepção ou Faturamento mensal; esta segunda opção aplica o mesmo fechamento usado pelo Sindi-Asseio.",
      "Em Valores e descontos, informe Vigente a partir de. A data da consulta determina qual regra entra no cálculo.",
      "Configure taxas financeiras e repasses profissionais.",
      "Salve as alterações e valide o reflexo nos novos agendamentos.",
    ],
    notes: ["A marcação exibe somente horários válidos, sem oferecer uma grade genérica de cinco em cinco minutos.", "Uma consulta de 30 minutos às 08:00 libera 08:30; um retorno de 20 minutos às 08:30 libera o próximo atendimento às 08:50."],
  },
  {
    id: "estatisticas",
    category: "Administração",
    title: "Estatísticas das consultas",
    summary: "Indicadores operacionais, financeiros, comparecimento e distribuições.",
    destination: "Configurações",
    audience: "Administrador",
    steps: [
      "Abra Configurações e clique em Estatísticas das consultas.",
      "Defina período, profissional, especialidade, convênio e status.",
      "Analise total de consultas, pacientes, atendimentos, faltas, cancelamentos e taxas.",
      "Confira valores previstos, recebidos, pendentes e ticket médio.",
      "Use as distribuições e a tabela detalhada para conferir os resultados.",
      "Clique em Imprimir relatório quando precisar compartilhar os indicadores.",
    ],
  },
  {
    id: "usuarios",
    category: "Administração",
    title: "Usuários, perfis e senhas",
    summary: "Cadastro de acesso, perfil, senha provisória, inativação e redefinição.",
    destination: "Usuários",
    audience: "Administrador e Gerente conforme permissão",
    steps: [
      "O perfil Master acessa todos os módulos e pode alterar evoluções clínicas de outros profissionais. O sistema preserva a autoria original e registra quem alterou.",
      "O Gerente pode consultar a lista e conferir perfis, mas não pode alterar acessos.",
      "Como Administrador, cadastre nome, e-mail e selecione o Perfil de acesso do novo usuário.",
      "Para as rotinas de materiais, escolha Auxiliar de Enfermagem, Farmácia ou Almoxarifado; essas opções aparecem diretamente no cadastro e na lista de usuários.",
      "Copie a senha provisória exibida uma única vez e entregue-a com segurança; o usuário deverá trocá-la no primeiro acesso.",
      "Durante a gravação, os campos e o botão ficam bloqueados imediatamente para impedir envio duplicado. Se houver falha, o sistema mostra uma orientação específica ou um protocolo para suporte.",
      "O sistema não envia a senha por e-mail. A senha provisória deve ser copiada pelo Administrador na janela de exibição única e entregue ao usuário por meio seguro.",
      "Como Administrador, use Editar para corrigir o perfil, Inativar para suspender o acesso ou Resetar senha para gerar uma nova senha provisória.",
      "Se o usuário esquecer a senha, deverá solicitar a redefinição ao Administrador; a nova senha provisória também será exibida somente na tela administrativa.",
    ],
    notes: ["Os perfis operacionais de materiais ficam vinculados ao login e não dependem de um cadastro profissional separado.", "Administrador com perfil profissional só acessa prontuário quando a regra clínica do cadastro permitir."],
  },
  {
    id: "auditoria",
    category: "Administração",
    title: "Auditoria",
    summary: "Consulta cronológica das alterações administrativas e clínicas.",
    destination: "Auditoria",
    audience: "Administrador",
    steps: [
      "Abra Auditoria e selecione a subpasta desejada.",
      "Consulte data, horário, ação, detalhe e responsável.",
      "Use as pastas de prontuários, agenda, financeiro, pacientes, usuários e exclusões.",
      "Gere o relatório quando precisar registrar ou revisar uma ocorrência.",
    ],
    notes: ["Os registros de auditoria são cronológicos e não devem ser editados."],
  },
  {
    id: "privacidade",
    category: "Administração",
    title: "Canal de privacidade",
    summary: "Recebimento e acompanhamento de solicitações LGPD com protocolo e acesso restrito.",
    destination: "Configurações",
    audience: "Administrador; canal público para titulares",
    steps: [
      "O titular acessa /privacidade, escolhe o tipo do pedido, informa o contato e recebe um protocolo.",
      "O formulário orienta a não incluir diagnóstico, senha, laudo ou documento na mensagem.",
      "Como Administrador, abra Configurações e selecione Canal de privacidade.",
      "Confirme a identidade do solicitante antes de entregar cópias, corrigir ou eliminar informações.",
      "Atualize o andamento para Recebida, Em análise, Concluída ou Arquivada.",
      "Consulte o Plano de adequação à LGPD em PDF para governança, segurança e resposta a incidentes.",
    ],
    notes: ["O pedido de eliminação depende das obrigações legais aplicáveis, inclusive às informações de saúde.", "As mensagens ficam disponíveis somente ao Administrador autenticado."],
  },
  {
    id: "backup",
    category: "Administração",
    title: "Backup do banco de dados",
    summary: "Exportação dos dados em ZIP e planilha Excel criptografados com senha única por backup.",
    destination: "Configurações",
    audience: "Administrador",
    steps: [
      "Abra Configurações e selecione Backup do banco de dados.",
      "Leia o aviso de confidencialidade e clique em Gerar e baixar backup.",
      "Baixe o ZIP e copie a senha aleatória exibida somente após a geração.",
      "Use 7-Zip ou WinRAR, informe a senha para extrair e repita a mesma senha quando o Excel solicitar a abertura da planilha.",
      "Armazene o ZIP em local seguro e guarde a senha separadamente, com acesso controlado.",
      "Registre a data do backup e mantenha uma rotina periódica de cópias.",
      "Como Master, use Importar backup para analisar o ZIP original por período e confirmar apenas a recuperação de consultas e evoluções faltantes.",
    ],
    notes: ["Somente o administrador autenticado pode gerar o arquivo.", "A senha não é fixa, não fica gravada no Manual e não pode ser recuperada após ser ocultada.", "O ZIP e a planilha interna usam a mesma senha única; se ela for perdida, gere uma nova cópia."],
  },
];

const categories = ["Todos", "Primeiros passos", "Atendimento", "Gestão", "Administração"] as const;

const accessRows = [
  ["Administrador", "Painel e visão operacional completa", "Somente se autorizado pelo cadastro clínico", "Configurações, estatísticas, usuários, auditoria e backup"],
  ["Gerente", "Painel e visão operacional completa", "Conforme cadastro profissional", "Gestão operacional e consulta de usuários; sem Configurações e Auditoria"],
  ["Usuário / Recepção", "Painel, fila e rotinas administrativas", "Sem acesso", "Marca consultas e retornos, inclusive quando já existem outros atendimentos; sem alterar registros clínicos protegidos"],
  ["Profissional", "Inicia na Fila e vê somente a própria agenda", "Conforme categoria e vínculo", "Fila, Manual e módulos clínicos autorizados; sem busca global"],
  ["Auxiliar de Enfermagem", "Não acessa a fila clínica", "Sem acesso", "Procedimentos e Exames: prepara materiais e registra a utilização"],
  ["Farmácia", "Não acessa a fila clínica", "Sem acesso", "Procedimentos e Exames e estoque exclusivo da Farmácia"],
  ["Almoxarifado", "Não acessa a fila clínica", "Sem acesso", "Almoxarifado: Estoque de Materiais e Mapa de Carga"],
];

export default function SystemManual({
  onNavigate,
  canNavigate,
}: {
  onNavigate: (view: ManualDestination) => void;
  canNavigate: (view: ManualDestination) => boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("Todos");
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  const filteredSections = useMemo(() => manualSections.filter(section => {
    if (category !== "Todos" && section.category !== category) return false;
    if (!normalizedQuery) return true;
    return [section.title, section.summary, section.audience, ...section.steps, ...(section.notes || [])]
      .join(" ")
      .toLocaleLowerCase("pt-BR")
      .includes(normalizedQuery);
  }), [category, normalizedQuery]);
  const openSummarySection = (id: string) => {
    setQuery("");
    setCategory("Todos");
    window.setTimeout(() => {
      const section = document.getElementById(`manual-${id}`) as HTMLDetailsElement | null;
      if (!section) return;
      section.open = true;
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  return <div className="system-manual">
    <section className="manual-hero">
      <div>
        <small>VIVACLIN SAÚDE • VERSÃO {APP_RELEASE} • REVISÃO {APP_REVISION}</small>
        <h2>Manual completo do sistema</h2>
        <p>Orientações atualizadas para o atendimento e para o controle separado dos estoques da Farmácia e do Almoxarifado.</p>
        <div className="manual-actions">
          <a className="primary" href="/manual-vivaclin-versao-9.6.0.pdf" download>⇩ Baixar manual em PDF</a>
          <a className="secondary" href="/plano-adequacao-lgpd-vivaclin.pdf" download>⇩ Plano LGPD em PDF</a>
          <button className="secondary" onClick={() => window.print()}>Imprimir esta página</button>
        </div>
      </div>
      <aside>
        <span>{manualSections.length}</span>
        <b>assuntos operacionais</b>
        <small>Atualizado na revisão {APP_REVISION}, em 11 de dezembro de 2026</small>
      </aside>
    </section>

    <section className="manual-version-policy panel" aria-labelledby="manual-version-policy-title">
      <div><small>PADRÃO DE VERSIONAMENTO</small><h3 id="manual-version-policy-title">Contagem sequencial das versões</h3><p>Cada atualização incrementa o terceiro número até 9. A atualização seguinte incrementa o segundo número e reinicia o terceiro em zero.</p></div>
      <div className="manual-version-sequence" aria-label="Exemplo da sequência de versões">{releaseVersionSequence(APP_RELEASE, 11).map((version, index, sequence) => <span key={version} className={version.endsWith(".0") ? "major-version" : undefined}>{version}{index < sequence.length - 1 && <em aria-hidden="true">→</em>}</span>)}</div>
    </section>

    <section className="manual-toc panel" aria-labelledby="manual-toc-title">
      <header><div><small>NAVEGAÇÃO DO MANUAL</small><h3 id="manual-toc-title">Sumário</h3><p>Selecione um assunto para abrir diretamente o passo a passo.</p></div><span>{manualSections.length} capítulos</span></header>
      <ol>{manualSections.map((section, index) => <li key={section.id}><button type="button" onClick={() => openSummarySection(section.id)}><span>{String(index + 1).padStart(2, "0")}</span><div><b>{section.title}</b><small>{section.category}</small></div><em>›</em></button></li>)}</ol>
    </section>

    <section className="manual-flow" aria-label="Fluxo correto do atendimento">
      <header><small>FLUXO OBRIGATÓRIO</small><h3>Jornada da consulta</h3></header>
      <ol>
        <li><span>1</span><div><b>Confirmar presença</b><small>Aguardando Chegar</small></div></li>
        <li><span>2</span><div><b>Realizar check-in</b><small>Aguardando Atendimento</small></div></li>
        <li><span>3</span><div><b>Iniciar consulta</b><small>Em atendimento</small></div></li>
        <li><span>4</span><div><b>Finalizar pelo profissional</b><small>Atendido</small></div></li>
      </ol>
      <div className="manual-notes"><b>Saídas alternativas</b><p>• Falta: mantém a consulta no histórico e libera o horário para nova marcação.</p><p>• Desmarcação: registra se o pedido foi do paciente ou da clínica, libera o horário e permite nova marcação.</p><p>• Remarcação: transfere a consulta para a nova data ou horário e mantém o histórico da alteração.</p></div>
    </section>

    <section className="manual-access panel">
      <div className="panel-head"><div><h2>Acesso por perfil</h2><p>Resumo das permissões aplicadas pelo sistema e pelo cadastro profissional.</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>PERFIL</th><th>FILA</th><th>PRONTUÁRIO</th><th>DEMAIS ACESSOS</th></tr></thead><tbody>{accessRows.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={cell}>{index === 0 ? <b>{cell}</b> : cell}</td>)}</tr>)}</tbody></table></div>
      <div className="manual-notes"><b>Validação do fluxo por perfil</b><p>• A tela ativa é conferida pela mesma regra que monta o menu. Ao trocar de perfil, um módulo sem permissão não permanece aberto.</p><p>• O perfil Profissional não usa a busca global: médicos e psicólogos pesquisam em Prontuários; esteticistas também podem usar Pacientes quando houver vínculo autorizado.</p><p>• Usuários inativos permanecem sem acesso funcional até a reativação pelo Administrador.</p></div>
    </section>

    <section className="manual-library">
      <div className="manual-library-head">
        <div><small>CONSULTA RÁPIDA</small><h3>Encontre a orientação desejada</h3><p>Pesquise uma ação ou filtre o manual por área do sistema.</p></div>
        <label><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex.: check-in, cancelar consulta, backup..." /></label>
      </div>
      <div className="manual-categories" aria-label="Filtrar manual por categoria">{categories.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
      <div className="manual-result-summary"><b>{filteredSections.length}</b><span>assunto(s) encontrado(s)</span>{(query || category !== "Todos") && <button onClick={() => { setQuery(""); setCategory("Todos"); }}>Limpar filtros</button>}</div>
      <div className="manual-sections">{filteredSections.map((section, index) => <details id={`manual-${section.id}`} className="manual-section panel" key={section.id} open={!query && category === "Todos" && index < 2}>
        <summary>
          <span className="manual-section-number">{String(manualSections.indexOf(section) + 1).padStart(2, "0")}</span>
          <div><small>{section.category}</small><h4>{section.title}</h4><p>{section.summary}</p></div>
          <em>⌄</em>
        </summary>
        <div className="manual-section-body">
          <div className="manual-audience"><b>Quem utiliza</b><span>{section.audience}</span></div>
          <ol>{section.steps.map((step, stepIndex) => <li key={step}><span>{stepIndex + 1}</span><p>{step}</p></li>)}</ol>
          {section.notes?.length ? <div className="manual-notes"><b>Atenção</b>{section.notes.map(note => <p key={note}>• {note}</p>)}</div> : null}
          {section.destination && canNavigate(section.destination) && <button className="secondary" onClick={() => onNavigate(section.destination!)}>Abrir {section.destination} →</button>}
        </div>
      </details>)}</div>
      {!filteredSections.length && <div className="empty-state">Nenhuma orientação corresponde à pesquisa. Tente outro termo ou limpe os filtros.</div>}
    </section>

    <section className="manual-support">
      <div><small>BOAS PRÁTICAS</small><h3>Proteção dos dados da clínica</h3></div>
      <ul>
        <li>Use somente seu próprio acesso e mantenha a senha em sigilo.</li>
        <li>Confirme paciente, profissional, data e horário antes de salvar alterações.</li>
        <li>Não compartilhe prontuários, backups ou relatórios por canais não autorizados.</li>
        <li>Ao identificar erro, registre a tela, o usuário, o horário e a ação realizada.</li>
      </ul>
    </section>
  </div>;
}
