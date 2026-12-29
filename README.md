# Vivaclin Saúde 9.7.0 — candidata à homologação

Consulte a documentação da entrega consolidada para o roteiro de recebimentos, conciliação, controle fiscal e Agenda do Dia. As instruções e o manual 9.6.0 abaixo são referências históricas.

## Revisão 360 da versão 9.6.0

- [Relatório técnico, comparação e testes](docs/REVISAO-360.md)
- [Homologação, backup e reversão](docs/HOMOLOGACAO-BACKUP-REVERSAO.md)
- [Implantação após autorização](PRODUCAO.md)
- [Manual de operação](public/manual-vivaclin-versao-9.6.0.pdf)

A emissão e a baixa de fatura ficam em `clinic_state`. Na aba Financeiro → Convênios, escolha o convênio e a competência para reimprimir a composição original. A emissão continua restrita à competência anterior. Os ZIPs de origem foram comparados e as notas de revisão anteriores foram preservadas como histórico.


Sistema web da Vivaclin Saúde preparado para:

- homologação e produção na Vercel com Next.js;
- banco externo no Supabase;
- envio de credenciais provisórias pelo Resend;
- execução no Sites com Vinext e banco D1.

## Alterações da versão 9.6.0

- Isolamento local, remoção de dados demonstrativos, validação de requisições e sessões.
- Bloqueio de duplicidade de agendamento e sobreposição; persistência de repasses por competência.
- Sem migração SQL. Consulte `docs/REVISAO-960-CONSOLIDADA.md` para limitações e critérios de liberação.

## Alterações da versão 9.5.8

- Confirma valor recebido e forma de pagamento das Consultas Externas no check-in. O recebimento é lançado automaticamente no controle fiscal, sem compor caixa ou repasses.
- Consultas externas finalizadas sem pagamento podem ser quitadas pela médica responsável, em Financeiro → Consultas externas.
- Preserva lançamentos anteriores e impede uma nova confirmação para o mesmo atendimento.

## Alterações da versão 9.5.7

- Consultas Externas usam o formulário de agendamento e as etapas de confirmação, check-in, fila e finalização.
- A Dra. Danielle e a Dra. Juliana registram no Financeiro o recebimento de suas consultas externas finalizadas. Cada consulta pode ter um recebimento fiscal.
- Recebimentos fiscais anteriores desta funcionalidade continuam visíveis na competência lançada.

## Alterações da versão 9.5.6

- Em Configurações → Convênios, cadastre e ative `Consultas Externas`. O convênio é interno, reservado ao lançamento fiscal.
- A Dra. Danielle e a Dra. Juliana selecionam o convênio em Consultas e registram a data e o valor recebido. A conta da médica deve corresponder ao seu cadastro profissional ativo.
- Em Financeiro → Consultas externas, a gestão acompanha valores por competência e médica. Os registros fiscais são armazenados separadamente dos agendamentos, do fluxo de caixa, dos repasses, da produção clínica e das faturas de convênio.

## Alterações da versão 9.5.5

- Organiza o Financeiro em abas superiores, com telas próprias para visão geral, produção médica, repasses, pendências, fechamento de convênios, histórico de convênios e movimentações.
- Carrega o cadastro estruturado de profissionais no Supabase. O relatório médico usa a mesma lista de consultas do sistema, resolve nomes antigos pelo cadastro e reconhece o responsável corrigido. Registros sem vínculo médico ficam fora da apuração do relatório e são sinalizados.
- A baixa de pendência no Financeiro é confirmada pelo servidor. O demonstrativo considera recebimentos com data registrada e sinaliza pagamentos sem data para conciliação.

## Alterações da versão 9.5.4

- Evita UPDATEs de consultas estruturadas quando todos os campos relevantes já são iguais aos dados lidos do Supabase. D1 mantém o caminho anterior.
- Evita gravações de snapshot exatamente idênticas sem lista de consultas e autosaves de conteúdo equivalente.
- Minimiza respostas da numeração de pacientes e validação de sessões; preserva a validação de sessão e as permissões.
- Deduplica consultas simultâneas de retornos; projeção SQL opcional, ativada somente após homologação.
- Nenhuma migração destrutiva. Consulte `docs/auditoria-360-v954.md` para limites, testes e rollback.

## Alterações da versão 9.5.3

- Exibe os cartões do fluxo de caixa em uma faixa única, com títulos sem quebra de linha e valores centralizados logo abaixo. A rolagem horizontal fica restrita à faixa.

## Alterações da versão 9.5.2

- Aplica aos cartões do Fluxo de caixa a mesma tipografia e o mesmo espaçamento dos cartões do Demonstrativo. A linha usa a largura disponível e tem rolagem horizontal em telas estreitas.

## Alterações da versão 9.5.1

- Amplia a área útil do Financeiro e ajusta a grade dos cartões do Demonstrativo para aproveitar a largura disponível.

## Alterações da versão 9.5.0

- Usa nos valores dos cartões do Demonstrativo o mesmo tamanho dos números da tabela de apuração por sócio.

## Alterações da versão 9.4.9

- Centraliza os títulos e os valores dos cartões do Demonstrativo e do Fluxo de caixa. O valor fica na linha abaixo do título.
- Abrevia os rótulos dos indicadores de caixa e do demonstrativo.

## Alterações da versão 9.4.8

- Encurta os rótulos dos indicadores do fluxo de caixa para facilitar a leitura na linha horizontal.

## Alterações da versão 9.4.7

- Mantém os indicadores do fluxo de caixa em uma linha, com rolagem horizontal em telas estreitas. Permite exibir entradas, saídas ou saldo e repasses.
- Na aba Lançamentos, a lista pode ser filtrada por descrição, período, tipo de lançamento e sócio do aporte. Os totais continuam referentes à competência selecionada.

## Alterações da versão 9.4.6

- Organiza o financeiro societário em três abas da mesma tela: Demonstrativo, Fluxo de caixa e Lançamentos. Todas usam a mesma competência e mantêm as edições ao alternar entre abas.
- O fluxo de caixa apresenta entradas, saídas apuradas e saldo projetado após os repasses. Na aba Lançamentos, o saldo do mês é recalculado conforme o valor é digitado. Os campos aceitam valores com vírgula decimal.

## Alterações da versão 9.4.5

- Adiciona lançamentos de receitas externas, despesas e aportes por data. O aporte identifica o sócio e reforça o saldo de caixa da competência.
- Apura 15% para Juber e 15% para Alexandre sobre o bruto das consultas recebidas de Danielle e Juliana. O cálculo usa a data da confirmação do pagamento no sistema. Para pagamentos antigos sem data, concilie o total de cada médica na competência do recebimento.
- A reserva de 30% atende às despesas operacionais primeiro. O demonstrativo distingue o repasse apurado, a parte disponível, a parte retida e a participação societária no resultado após os repasses disponíveis.
- Os valores retidos são exibidos na competência em que foram apurados. O painel é gerencial e a liberação indicada serve à conferência antes de pagamentos.

## Alterações da versão 9.4.4

- Acrescenta o demonstrativo societário em Financeiro, com retenção de 30% das consultas recebidas por Danielle e Juliana, remuneração de 70% e rateio do resultado pelas cotas de 35%, 35%, 15% e 15%.
- A apuração automática usa a data do atendimento e o status de pagamento atual. Os perfis Master, Administrador e Gerente podem informar outras receitas, despesas e valores conciliados para substituir o total automático de cada médica na competência.
- O demonstrativo serve à gestão e à conferência. A gravação registra os valores informados por competência na base existente de D1 ou Supabase. O quadro de entrada dos sócios fica fora do resultado operacional.

## Alterações da versão 9.4.3

- Permite solicitar retorno fora do prazo com justificativa. A Gerência ou a Administração recebe a pendência, autoriza no sistema e libera o agendamento no Portal do Paciente.
- Acrescenta profissional ao cadastro e ao filtro de regras de Valores e descontos.

## Alterações da versão 9.4.2

- Adiciona filtros por profissional e especialidade e exportação Excel nas duas listas de Retornos.

## Alterações da versão 9.4.1

- Adota a sequência de três números. Use `npm run version:next` para obter a próxima versão. Após 9.4.9, a sequência continua em 9.5.0.

## Alterações da versão 9.4

- Permite à equipe agendar um retorno após o prazo com justificativa registrada na consulta e confirmação explícita.

## Alterações da versão 9.3

- Reutiliza o catálogo de prescrições carregado ao entrar no sistema.
- Reduz o trabalho da busca global e dos avisos de retorno.
- Envia ao banco somente os campos alterados na gravação automática.

## Alterações da versão 9.2

Este pacote usa o acesso anterior à atualização de segurança por e-mail. O cadastro do paciente não exige código por e-mail. Para a equipe, o administrador continua responsável pela recuperação da senha.

- Leituras independentes da agenda e do cadastro em paralelo ao abrir o sistema.
- A abertura carrega os dados sem gravar uma cópia automática quando não houve edição.

## Alterações da versão 9.1

- Verificação de e-mail, recuperação de senha e alertas de segurança no Portal do Paciente e no sistema da clínica.

## Alterações da versão 9.0

- Logotipo Vivaclin Saúde como marca d’água no fundo da página de agendamento e remoção da decoração atrás das médicas.

## Alterações da versão 8.9

- Correção do recorte na manga da Dra. Danielle na abertura do agendamento.

## Alterações da versão 8.8

- Selo Agendado pelo Paciente para consultas marcadas pelo Portal do Paciente, inclusive nas visões consolidadas da agenda.
- Correção do contorno do jaleco no retrato do agendamento.

## Alterações da versão 8.7

- Rodapé do Portal do Paciente com telefone, endereço e link Como chegar.

## Alterações da versão 8.6

- Agendamento com terracota suave e retrato sobre fundo claro com marca d’água.

## Alterações da versão 8.5

- A abertura do agendamento ganha uma mensagem de acolhimento ao lado da foto.

## Alterações da versão 8.4

- Portal do Paciente com atalhos por área, seleção automática quando há um único profissional e agenda de quatro dias.
- Cartões de profissionais com retratos e formação e identidade visual Vivaclin atualizada.
- Inclui os ajustes de acesso do paciente publicados após a primeira versão 8.3.

## Alterações da versão 8.3

- O Portal do Paciente abre na busca de horários. Após escolher, o paciente entra ou se cadastra para confirmar.

## Alterações da versão 8.2

- A troca de convênio recalcula a cobrança da consulta finalizada. Após vincular uma evolução, o sistema abre o prontuário da consulta de destino.

## Alterações da versão 8.1

- O Master pode corrigir data, horário e convênio de consultas finalizadas com preservação do prontuário e do pagamento registrado.

## Alterações da versão 8.0

- Lista de chamamento em Retornos para pacientes sem consulta há mais de 60 dias, com telefone, e-mail e acesso ao novo agendamento.

## Alterações da versão 7.9

- Cadastro dos dados da clínica em Configurações, com CNPJ e identificação no relatório médico de produção.

## Alterações da versão 7.8

- O vínculo de prontuário valida as evoluções e consultas do paciente selecionado. Outras gravações no sistema não invalidam a busca.

## Alterações da versão 7.7

- Agendamento e edição mostram a gravação em andamento, sucesso ou erro junto aos botões.

## Alterações da versão 7.6

- A ferramenta de vínculo permite selecionar cadastros antigos de pacientes sem ID e verifica a consulta antes de vincular.

## Alterações da versão 7.5

- O filtro de Estatísticas das consultas usa o cadastro de profissionais e agrupa nomes históricos quando a correspondência é única.

## Alterações da versão 7.4

- A correção de finalização indevida pode ajustar uma baixa incorreta após confirmação do Master. A busca do backup aproveita o paciente da lupa e o cadastro formata telefone e CPF.

## Alterações da versão 7.3

- A busca direta pela referência pesquisa no banco, planilha e ZIP mesmo antes de selecionar o cadastro do paciente.

## Alterações da versão 7.2

- A busca do banco lista uma evolução legada quando diferenças no nome impedem que o prontuário leia o registro.

## Alterações da versão 7.1

- A ferramenta de vínculo permite abrir o texto completo da evolução antes de confirmar.

## Alterações da versão 7.0

- A busca de evoluções reconhece referências com separadores diferentes e cadastros duplicados com o mesmo CPF.

## Alterações da versão 6.9

- Busca de evoluções pela aba Prontuários da planilha XLSX, com confirmação visual da busca, contagem de resultados e trecho da evolução.

## Alterações da versão 6.8

- A busca para vincular evoluções usa o banco do sistema por padrão e exibe os campos de arquivo e senha apenas para a fonte ZIP.

## Alterações da versão 6.7

- O Master pode buscar um paciente e vincular uma evolução sem consulta à consulta correta, a partir do sistema ou de um ZIP de backup.

## Alterações da versão 6.6

- A importação de backup recupera evoluções pela referência antiga quando há uma consulta correspondente inequívoca no sistema.

## Alterações da versão 6.5

- A Fila de Atendimento lista médicos ativos do cadastro e imprime a aba com os filtros selecionados.

## Alterações da versão 6.4

- O Master pode usar Editar para corrigir data, horário e convênio de uma consulta finalizada por engano. O editor do prontuário inclui Justificar.

## Alterações da versão 6.3

- O filtro de profissionais em Retornos usa os cadastros ativos e reconhece variantes históricas sem ambiguidade.

## Alterações da versão 6.2

- A confirmação de retorno usa o mesmo limite de armazenamento que os outros fluxos no Supabase.

## Alterações da versão 6.1

- O Master pode converter uma consulta particular marcada como paga em retorno sem cobrança. A situação financeira anterior fica registrada na auditoria.

## Alterações da versão 6.0

- A tela de correção para retorno explica bloqueios e reconhece cadastros duplicados com mesmo nome e CPF.

## Alterações da versão 5.9

- Corrigir para retorno aparece na consulta posterior quando há origem elegível. Uma forma de pagamento selecionada só impede a correção quando o pagamento está confirmado.

## Alterações da versão 5.8

- O salvamento da evolução principal e o encerramento (inclusive histórico) enviam somente os dados da consulta aberta. O armazenamento do Supabase aceita um histórico maior.

## Alterações da versão 5.7

- Os formulários de correção do médico responsável e de conversão para retorno usam campos em coluna com altura adequada para o motivo.

## Alterações da versão 5.6

- O Master pode corrigir uma consulta particular finalizada e sem pagamento para retorno sem cobrança, vinculando a consulta de origem elegível e registrando o motivo na auditoria.

## Alterações da versão 5.5

- O perfil Master pode corrigir o médico responsável por uma consulta finalizada. A correção exige motivo, fica em Auditoria → Consultas e agenda e preserva o prontuário original.

## Alterações da versão 5.4

- Instalação da Vercel usa as versões registradas no arquivo de dependências.

## Alterações da versão 5.3

- Nova consulta abre com o paciente selecionado e seu convênio ativo. O cadastro inclui sexo, estado civil e convênio.

## Alterações da versão 5.2

- Busca de pacientes por nome exato, tanto no cadastro quanto no topo, com agrupamento visual de cadastros com o mesmo nome e CPF.

## Alterações da versão 5.1

- Salvar e finalizar atendimento grava a evolução e confirma o encerramento da consulta selecionada sem reenviar todas as consultas e evoluções;
- conflitos de edição mantêm a evolução digitada no prontuário e exibem mensagem;
- Manual do Sistema disponível em `/manual-vivaclin-versao-5.1.pdf`.

## Alterações da versão 5.0

- Configurações > Backup do banco de dados > Importar backup permite ao Master analisar o ZIP original e recuperar consultas e evoluções faltantes por período;
- a importação usa o estado do sistema contido no arquivo, requer pacientes já cadastrados, preserva registros existentes e registra a ação na auditoria;
- Manual do Sistema disponível em `/manual-vivaclin-versao-5.0.pdf`.

## Alterações da versão 4.9

- o Master pode salvar a evolução e finalizar diretamente consultas anteriores a 18/11/2026 que ainda estejam agendadas, aguardando chegar ou aguardando atendimento. A finalização preserva o profissional responsável e registra a recomposição na auditoria;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.9.pdf`.

## Alterações da versão 4.8

- o perfil Master abre o prontuário diretamente pela Agenda do Dia, por Consultas ou pelo Cadastro de Pacientes e edita evoluções fora do atendimento;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.8.pdf`.

## Alterações da versão 4.7

- o perfil Master acessa todos os módulos e pode corrigir evoluções clínicas de outros profissionais, com registro na auditoria;
- instalações Supabase existentes devem executar `supabase/MIGRACAO_PERFIL_MASTER_V47.sql` antes de atribuir o novo perfil;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.7.pdf`.

## Alterações da versão 4.6

- a seleção do paciente na busca da barra superior abre o cadastro com o paciente selecionado;
- a busca no Cadastro de Pacientes alinha o cartão selecionado abaixo da barra superior;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.6.pdf`.

## Alterações da versão 4.5

- no Cadastro de Pacientes, Buscar, Enter e a seleção de uma sugestão exibem o paciente selecionado no topo da lista;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.5.pdf`.

## Alterações da versão 4.4

- salvamento de pacientes confirma a gravação, recupera conflitos entre cadastros simultâneos e repete tentativas com a mesma identidade;
- falhas de cadastro preservam os dados no formulário e podem incluir referência de diagnóstico;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.4.pdf`.

## Alterações da versão 4.3

- a tabela particular de 2026 permanece fixa de 01/01/2026 a 31/10/2026;
- Configurações > Valores e descontos permite registrar o início da vigência de cada regra. A partir de 01/11/2026, a data da consulta determina a regra aplicável;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.3.pdf`.

## Alterações da versão 4.2

- valores particulares de R$ 180,00 (Gastroenterologia, Reumatologia e Geriatria) e R$ 150,00 (Clínico Geral) passam a valer também para agendamentos existentes e novos;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.2.pdf`.

## Alterações da versão 4.1

- consultas particulares finalizadas de 01/01/2026 a 31/10/2026 usam R$ 180,00 em Gastroenterologia, Reumatologia e Geriatria e R$ 150,00 em Clínico Geral;
- Manual do Sistema disponível em `/manual-vivaclin-versao-4.1.pdf`.

## Alterações da versão 4.0

- o retorno gratuito pode ser marcado do dia seguinte à consulta até o 30º dia, contando a data da consulta como o primeiro dia;
- Editar dados libera os campos do agendamento. Alterar apenas a data ou o horário dentro do prazo preserva o retorno gratuito;
- Manual do Sistema atualizado para a versão 4.0, revisão 400, disponível em `/manual-vivaclin-versao-4.0.pdf`.

## Alterações da versão 3.9

- Agendar retorno carrega a consulta de origem, mantém o profissional e a especialidade e exige apenas a data e o horário dentro do prazo, com valor zero;
- a opção Marcar nova consulta permite escolher outro profissional ou especialidade com o preço da nova consulta;
- Manual do Sistema atualizado para a versão 3.9, revisão 390, disponível em `/manual-vivaclin-versao-3.9.pdf`.

## Alterações da versão 3.8

- Editar na Agenda do Dia abre o formulário preenchido com os dados da consulta selecionada;
- Manual do Sistema atualizado para a versão 3.8, revisão 380, disponível em `/manual-vivaclin-versao-3.8.pdf`.

## Alterações da versão 3.7

- administradores podem desmarcar consultas na Fila de Atendimento pelo menu Mais opções, inclusive nos status Aguardando Atendimento e Em atendimento;
- a origem da desmarcação fica registrada no histórico, e o horário é liberado;
- o ícone de prontuário da Fila abre diretamente a consulta selecionada;
- Manual do Sistema atualizado para a versão 3.7, revisão 370, disponível em `/manual-vivaclin-versao-3.7.pdf`.

## Alterações da versão 3.6

- impressão do relatório de produção médica em A4 vertical com cabeçalho por profissional, total de repasse e espaço para assinatura;
- identificação geral do sistema atualizada para a versão 3.6, revisão 360;
- relatório médico de produção no Financeiro, com extração por dia, mês, ano ou período personalizado, filtros por profissional e convênio, totais recebidos e pendentes, impressão/PDF e exportação CSV;
- cada prescrição salva oferece as ações Imprimir com data e Imprimir sem data, sem alterar a data preservada no prontuário e na auditoria;
- data da prescrição editável pelo médico antes do salvamento, preservando separadamente a data e hora real de criação para auditoria;
- controles distintos no estoque da Farmácia para Estoque padrão e Medicamentos gratuitos, cada um com métricas e listagem próprias;
- impressão de prescrições acionada somente depois que o receituário estiver montado no navegador, evitando página em branco;
- bloco de identificação do profissional alinhado à esquerda no cabeçalho da receita;
- controle de medicamento gratuito no estoque da Farmácia, com valor ao paciente zerado, filtro Gratuitos/Cobrados, identificação visual e trilha de auditoria;
- Manual do Sistema e PDF atualizados para a versão 3.6, revisão 360, disponível em `/manual-vivaclin-versao-3.6.pdf`.

## Alterações da versão 3.5

- identificação geral do sistema atualizada para a versão 3.5, revisão 355;
- cada módulo passa a ser aberto em uma instância isolada, descartando imediatamente os elementos da tela anterior;
- ao sair do prontuário, listas e botões de outros prontuários não permanecem na Fila de Atendimento, Agenda do Dia, Check-in, Confirmar Presença, Retornos ou Histórico;
- ao abrir um prontuário, a tela clínica continua vinculada exclusivamente ao paciente selecionado;
- correção direcionada ao comportamento observado com sessões e dados reais no ambiente de produção, sem modificar os registros existentes;
- identificação superior do prontuário alterada de Perfil para Paciente;
- Manual do Sistema e PDF atualizados para a versão 3.5, revisão 355, disponível em `/manual-vivaclin-versao-3.5.pdf`.

## Alterações da versão 3.4

- identificação geral do sistema atualizada para a versão 3.4, revisão 345;
- abertura direta do prontuário do paciente selecionado, sem exibir opções de outros pacientes dentro da tela clínica;
- criação de nova prescrição por médico com CRM em qualquer status da consulta;
- histórico de prescrições disponível para reutilização em uma nova receita, inclusive quando emitido por outro médico;
- prescrições anteriores imutáveis e protegidas contra alteração ou exclusão;
- perfil Médico Administrador incluído exclusivamente na homologação para reproduzir e validar o fluxo informado;
- funcionalidades, cadastros e dados existentes preservados sem alteração;
- Manual do Sistema e PDF atualizados para a versão 3.4, revisão 345, disponível em `/manual-vivaclin-versao-3.4.pdf`.

## Alterações da versão 3.3

- ajuste controlado dos valores de compra e venda diretamente no cadastro do material;
- motivo obrigatório e identificação do usuário, data e horário de cada alteração;
- histórico com preço anterior, novo preço e saldo existente no momento do ajuste;
- cálculo do impacto da alteração no custo do estoque e no valor potencial de venda;
- manutenção da separação entre Farmácia e Almoxarifado e das permissões já configuradas;
- filtros combináveis de status e Atendimento / Convênio na consulta da Agenda do Dia por período;
- compatibilidade de exibição para consultas antigas sem campos recentes, corrigindo a abertura da Agenda do Dia, Consultas, Histórico e Pendências de Pagamento;
- opção Todos os profissionais na Agenda do Dia e na consulta por período, mantendo bloqueios e horários livres restritos à seleção individual;
- ferramenta de prescrição médica no prontuário, disponível ao médico responsável durante o atendimento, com itens estruturados, histórico, auditoria, impressão A4 e unificação seletiva de receitas já salvas;
- acesso de homologação Entrar como Médico, exclusivo da prévia privada e vinculado ao perfil Profissional da Dra. Danielle Costa;
- compatibilidade de tipagem estrita no painel de Marketing, restaurando a compilação completa na Vercel;
- correção do acesso médico de homologação para iniciar o atendimento e abrir automaticamente o prontuário, inclusive com cadastros profissionais antigos sem a classificação médica completa;
- ambiente local de homologação com os mesmos perfis de Administrador, Médico e Marketing da prévia privada;
- recuperação segura dos profissionais e dados mínimos de teste quando uma base de homologação estiver vazia ou incompleta, sem modificar a produção;
- auditoria funcional de abertura dos módulos administrativos, clínicos, financeiros, estoque, mapa de carga, marketing, configurações, usuários, auditoria e manual;
- correção definitiva para que atendimentos finalizados não retornem aos módulos Confirmar Presença e Check-in, mesmo diante de duplicidade ou sessão antiga;
- impressão da prescrição com cabeçalho clínico padronizado: médico e registro profissional à esquerda, marca Vivaclin à direita e data/hora junto aos dados do paciente;
- Manual do Sistema e PDF da versão 3.3 consolidados na revisão 343.

## Alterações da versão 3.2

- limite temporário de tentativas no login, no agendamento público e no canal de privacidade;
- validação de permissões no servidor para impedir alterações fora do perfil autorizado;
- derivação de senhas com PBKDF2-HMAC-SHA256 no limite máximo de 100.000 iterações suportado pelo ambiente de produção;
- troca de senha encerra sessões anteriores e cria uma nova sessão autenticada;
- cabeçalhos de segurança e proibição de cache nas respostas de API;
- credenciais iniciais fixas retiradas do código e dos scripts de banco, sem alterar usuários ou dados existentes;
- correção da autenticação DB-05 causada por configuração de PBKDF2 acima do limite do ambiente, sem alterar usuários ou senhas existentes;
- Portal do Paciente com acesso por CPF e senha, cadastro no primeiro acesso, resumo da última consulta e decisão automática entre retorno e nova consulta;
- retirada do atalho público “Canal de privacidade e direitos LGPD” da tela inicial, mantendo o canal em `/privacidade` e na área administrativa de Configurações;
- página inicial com as abas **Portal Vivaclin** e **Portal do Paciente**, mantendo separados os acessos de funcionários e pacientes;
- classificação automática da escolha do paciente como **Retorno** ou **Nova consulta**, conforme a última consulta finalizada, o profissional, a especialidade e o prazo de 30 dias;
- Manual do Sistema e PDF atualizados para a versão 3.2, revisão 329, disponível em `/manual-vivaclin-versao-3.2.pdf`.
- O painel de Marketing mantém todas as especialidades e todos os canais ativos visíveis; quando não há lançamento, quantidades e percentuais aparecem como zero.
- O perfil Marketing não visualiza nem acessa o Manual do Sistema pelo menu, cabeçalho, notificações ou navegação direta.
- As estatísticas de Marketing podem ser filtradas por dia, mês, ano ou período personalizado e exportadas em CSV, sempre sem dados pessoais.
- A revisão de segurança 321 adiciona validação central da origem das gravações, limites de requisição por rota, sessões de homologação mais curtas e novos cabeçalhos defensivos.
- A revisão 322 corrige o cadastro de usuários: impede envio duplicado, diferencia sessão expirada de indisponibilidade e devolve protocolo em falhas do servidor.
- A revisão 323 bloqueia imediatamente uma segunda solicitação de cadastro e orienta o administrador a não repetir o cadastro quando o e-mail de acesso já tiver sido recebido.
- A revisão 324 restaura o fluxo administrativo da versão 3.1: a senha provisória é exibida somente ao Administrador, não é enviada por e-mail e deve ser trocada pelo usuário no primeiro acesso; esquecimentos são resolvidos por redefinição administrativa.
- A revisão 325 adiciona os `GRANT` explícitos exigidos por projetos, branches e resets recentes do Supabase, mantendo as tabelas internas restritas ao `service_role` e corrigindo o erro `42501 / permission denied` no cadastro de usuários.
- A revisão 326 torna a migração de permissões compatível com bancos antigos ou parciais, verificando a existência de cada tabela antes de revogar acessos públicos e evitando o erro `42P01`.
- A revisão 327 consolida essas melhorias como versão 3.2 e disponibiliza a migração corrigida em `supabase/MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql`.
- A revisão 328 inclui na migração 3.2 a autorização do perfil Marketing em bancos antigos e apresenta a referência `DB-08` quando a restrição ainda não foi atualizada.
- A revisão 329 adiciona exclusão controlada em Estoque de Materiais e Mapa de Carga, reposição no mesmo cadastro, bloqueio de exclusão com saldo ou pedido aberto e cálculo do custo médio ponderado nas novas entradas.
- A revisão 330 identifica a versão 3.3 e adiciona ajuste de preços com justificativa, responsável, histórico e métricas de impacto financeiro.
- A revisão 331 inclui filtros de status, atendimento particular, todos os convênios ou convênio específico na Agenda do Dia.
- A revisão 332 normaliza consultas antigas na leitura e impede falhas de abertura em Agenda do Dia, Consultas, Histórico e Pendências de Pagamento, sem excluir ou alterar os registros existentes.
- A revisão 333 acrescenta a seleção Todos os profissionais para visualizar as consultas consolidadas na Agenda do Dia e por período.
- A revisão 334 acrescenta ao painel de Marketing o filtro por origem em “Como conheceu a clínica?”, combinável com dia, mês, ano ou período personalizado e aplicado também ao CSV e à impressão.
- A revisão 335 acrescenta geração, armazenamento e impressão de prescrição médica no prontuário, restrita ao médico responsável com CRM cadastrado e consulta em atendimento.
- A revisão 336 acrescenta o botão Entrar como Médico exclusivamente na prévia privada, permitindo validar o fluxo do perfil Profissional sem senha e sem alterar o login de produção.
- A revisão 337 corrige a tipagem dos mapas de pacientes usados nas estatísticas de Marketing e restaura a compilação completa na Vercel, sem alterar os dados cadastrados.
- A revisão 338 recupera a identificação médica em cadastros profissionais antigos, libera o início do atendimento para o médico responsável e abre o prontuário automaticamente após a confirmação no banco.
- A revisão 339 fortalece a homologação local e privada, preserva os profissionais essenciais quando a base de teste está vazia ou incompleta e valida a abertura dos módulos novos sem alterar a base de produção.
- A revisão 340 move a abertura da prescrição médica para o ícone Rx da barra de ferramentas do prontuário e organiza o formulário em área de medicamentos e painel lateral de notas, conforme a referência visual validada.
- A revisão 341 deixa explícita a inclusão de vários medicamentos na mesma prescrição da consulta; os itens permanecem reunidos até o médico salvar e imprimir um único documento.
- A revisão 342 impede a regressão de consultas finalizadas para etapas anteriores e permite selecionar duas ou mais prescrições, escolher seus medicamentos e gerar uma nova receita consolidada, preservando as originais.
- A revisão 343 ajusta o receituário impresso ao padrão visual da clínica, com identificação do profissional, marca Vivaclin, paciente, CPF, data e hora no cabeçalho.
- A revisão 344 identifica a entrega como versão 3.4, preservando os dados e as funcionalidades consolidadas até a revisão anterior.
- A revisão 345 corrige a abertura direcionada do prontuário, libera novas prescrições médicas em qualquer status, preserva documentos anteriores e adiciona o perfil Médico Administrador à homologação.
- A revisão 350 identifica a versão 3.5 e isola a renderização de cada módulo para impedir que listas ou atalhos do prontuário permaneçam visíveis depois da navegação.
- A revisão 351 ajusta a identificação visual do prontuário aberto de Perfil para Paciente.
- A revisão 352 força a substituição completa da lista de prontuários pela tela exclusiva do paciente selecionado, impedindo que cartões de outros pacientes permaneçam visíveis no perfil Administrador/Médico em produção.
- A revisão 353 acrescenta “Especialidade de Atuação” ao cadastro profissional e atualiza o receituário impresso com nome completo, CRM, especialidade cadastrada, telefone da clínica e endereço no rodapé, retirando o bloco de assinatura nominal.
- A revisão 354 transfere a especialidade impressa no receituário para um cadastro próprio no módulo de Prescrição: cada médico cadastra, seleciona e reutiliza suas especialidades, sem alterar receitas anteriores.
- A revisão 355 permite classificar a receita como comum ou de medicamento controlado; nas controladas, o endereço cadastrado do paciente é gravado na receita e impresso logo abaixo do CPF.

## Alterações da versão 3.0

- a tela inicial de login agora apresenta o acesso destacado **Sou paciente - Agendar consulta ou retorno**;
- o paciente é direcionado ao portal público sem login e permanece restrito ao fluxo de agendamento;
- o formulário de login e os perfis de segurança dos funcionários foram preservados;
- o Manual do Sistema e o PDF foram atualizados para a versão 3.0, revisão 300.

## Alterações da versão 2.9

- o portal público permite escolher entre Consulta e Retorno;
- o retorno é validado pelo prazo de 30 dias, profissional e especialidade da consulta finalizada;
- o valor estimado é apresentado antes da confirmação para atendimentos em que a cobrança é do paciente;
- para o IPSM, nenhum valor é mostrado ao paciente e o portal informa que o pagamento é realizado diretamente pelo convênio;
- o tipo do agendamento e o preço calculado pelo servidor são gravados na consulta e incluídos na confirmação por e-mail;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.9, revisão 290.

## Alterações da versão 2.8

- o agendamento público agora solicita o tipo de atendimento: Particular ou Convênio;
- ao escolher Convênio, a página mostra somente os convênios ativos cadastrados em Configurações;
- a escolha é gravada na consulta e aparece na coluna Atendimento / Convênio da agenda interna;
- o e-mail e a tela de confirmação informam o tipo de atendimento e o convênio selecionado;
- os fluxos existentes de pacientes, profissionais, especialidades, agenda e horários foram preservados;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.8, revisão 280.

## Alterações da versão 2.7

- clientes podem marcar consultas em `/agendamento` sem login e sem acesso às funções internas;
- especialidades, profissionais ativos, convênios e intervalos são carregados da configuração do sistema;
- a página pública consulta a agenda real e exibe somente horários sem consulta ou bloqueio;
- o horário é revalidado no servidor antes da gravação para impedir sobreposição;
- a consulta é incluída na agenda interna com status Agendada e protocolo de confirmação;
- nome e telefone são registrados para contato, com consentimento e proteção contra preenchimento automatizado básico;
- o agendamento público exige um e-mail válido e envia automaticamente protocolo, profissional, especialidade, data e horário;
- a página pública de agendamento apresenta a logo e a identificação visual da Vivaclin;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.7, revisão 270.

## Alterações da versão 2.4

- cada material agora possui um setor responsável obrigatório: Farmácia ou Almoxarifado;
- cadastros, saldos, indicadores, reposições, movimentações e requisições são filtrados por setor;
- os perfis Farmácia e Almoxarifado visualizam e movimentam somente os materiais do próprio setor;
- Gerência e Administração mantêm a visão consolidada e podem reclassificar o setor responsável de um material;
- pedidos clínicos utilizam exclusivamente materiais cadastrados na Farmácia;
- pedidos internos não podem misturar materiais da Farmácia e do Almoxarifado;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.4, revisão 240.

## Alterações da versão 2.3

- o início do atendimento agora é confirmado no banco antes de liberar o prontuário;
- o botão “Salvar e finalizar atendimento” grava a evolução e finaliza a consulta em uma única operação;
- a finalização reconhece a primeira evolução ainda aberta na tela, sem exigir sair, reabrir, editar e salvar novamente;
- durante a gravação, os botões ficam bloqueados para evitar finalizações duplicadas;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.3, revisão 230.

## Alterações da versão 2.2

- o status da consulta estruturada no banco passou a ser a fonte definitiva do fluxo operacional;
- atendimentos já iniciados ou finalizados não retornam indevidamente para “Aguardando Chegar” nem reaparecem no Check-in;
- divergências antigas entre a consulta e a cópia auxiliar do estado são reconciliadas automaticamente ao carregar o sistema;
- informações auxiliares de histórico, como remarcações, continuam preservadas durante a reconciliação;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.2, revisão 220.

## Alterações da versão 2.1

- o perfil Usuário/Recepção tem sua permissão de agendamento validada pela política central de segurança;
- o Atendente pode criar consultas, avaliações, acompanhamentos e retornos mesmo quando o paciente já possui outro atendimento em qualquer status;
- conflitos de horário, bloqueios de agenda e a proteção de consultas em atendimento ou finalizadas continuam ativos;
- o Administrador pode gerenciar em Configurações a lista do campo “Como conheceu a clínica?”;
- o Administrador pode criar usuários com o perfil Marketing, que acessam exclusivamente estatísticas agregadas desse campo;
- o perfil Marketing não recebe nomes, CPF, telefone, agendas, prontuários, financeiro ou acesso de escrita;
- o painel de Marketing apresenta quantidades por especialidade, comparecimentos, faltas, desmarcações, atendimentos em aberto, retornos, particulares, convênios e taxas;
- a prévia privada oferece acesso de homologação sem senha aos perfis Administrador e Marketing, indisponível fora do domínio de testes;
- o primeiro cadastro no Portal do Paciente exige a seleção de uma origem ativa configurada pela clínica;
- somente as opções ativas dessa lista aparecem no cadastro do paciente e alimentam as estatísticas de origem;
- o Manual do Sistema e o PDF foram atualizados para a versão 2.1, revisão 210.

## Alterações da versão 2.0

- o cadastro do paciente passou a utilizar identificador estável, preservando consultas, histórico e evoluções quando o nome é alterado;
- foi incluído o campo “Como conheceu a clínica?” e a distribuição por origem nas Estatísticas das consultas;
- gravações clínicas e a finalização do atendimento passaram a exigir confirmação efetiva do banco.

## Alterações da versão 1.9

- a Agenda do Dia não cria linhas visuais para os minutos internos de uma consulta e mostra apenas o início de cada atendimento e os horários livres;
- o médico vinculado ao perfil Administrador pode editar a evolução da consulta a qualquer momento, com identificação da alteração na auditoria;
- as evoluções complementares destacadas pela barra verde ficam editáveis somente pelo médico Administrador que as registrou e possuem salvamento individual com auditoria;
- evoluções de outros médicos permanecem disponíveis apenas para leitura, ainda que o usuário também possua perfil Administrador;
- o médico só pode registrar ou alterar evoluções quando o número do CRM estiver preenchido no cadastro profissional;
- toda a aplicação, o pacote de código e o Manual passam a identificar oficialmente a versão 1.9;
- Manual atualizado para a revisão 190, sem expor permissões internas de alteração de prontuários.

## Alterações da versão 1.8

- consultas e retornos passam a usar, separadamente, as durações configuradas para cada especialidade;
- os horários para marcação deixam de ser exibidos em uma grade genérica de cinco em cinco minutos;
- o próximo atendimento pode começar exatamente no término real do anterior, inclusive após um retorno;
- conflitos consideram toda a duração de consultas e retornos e impedem sobreposição;
- os bloqueios e as operações em lote da Agenda do Dia respeitam os intervalos configurados;
- a Agenda do Dia exibe a duração correta do retorno e o horário real de término;
- a aba do navegador usa o ícone laranja da Vivaclin em SVG, ICO, PNG, Apple Touch, Safari fixado, Android e blocos do Windows;
- esta correção de compatibilidade de navegadores permanece identificada como versão 1.8;
- Manual atualizado para a revisão 185.

## Alterações da versão 1.7

- o cadastro de pacientes passou a usar uma rota dedicada, com uma carga de dados muito menor;
- falhas transitórias de rede são repetidas automaticamente em até três tentativas, com tempo limite controlado;
- reenvios do mesmo cadastro são idempotentes e não criam pacientes duplicados;
- o botão informa “Salvando…” e fica bloqueado até a confirmação do banco;
- mensagens técnicas como `Failed to fetch` foram substituídas por orientações em português, mantendo o formulário preenchido quando a conexão continua indisponível;
- removida a segunda gravação automática que ocorria após um cadastro já confirmado;
- Manual atualizado para a revisão 184.

## Alterações da versão 1.6

- removidas as extensões `.ts` dos imports internos usados pelo código da aplicação;
- corrigida a falha de TypeScript que interrompia o build da Vercel em `app/role-access.ts`;
- os módulos de Almoxarifado, Estoque e Procedimentos permanecem compatíveis com o build do Sites e da Vercel;
- incluída uma verificação automática para impedir que imports incompatíveis retornem em novas versões;
- Manual atualizado para a revisão 183.

## Alterações da versão 1.5

- o sistema, o código e o Manual passam a identificar a versão atual como 1.5;
- a numeração oficial avança uma casa por atualização: 1.5, 1.6, 1.7, 1.8 e 1.9;
- depois da versão 1.9, a sequência passa para 2.0 e continua em 2.1, 2.2 e assim sucessivamente;
- o mesmo critério será aplicado após 3.9 para formar 4.0, mantendo uma única identificação oficial em toda a aplicação.

## Alterações da versão 1.4

- o prontuário passa a oferecer uma barra de formatação nos campos editáveis da evolução clínica;
- foram incluídos Negrito, Itálico, Sublinhado, lista com marcadores, lista numerada, família da fonte e tamanho da fonte;
- o botão “Limpar formato” remove a formatação aplicada ao trecho selecionado;
- evoluções formatadas continuam sendo gravadas no banco e aparecem formatadas na leitura e na impressão;
- registros antigos em texto simples permanecem compatíveis e podem ser editados sem perda de conteúdo;
- textos colados no editor entram como texto simples, evitando estilos externos indesejados;
- o backup em Excel mantém o conteúdo clínico legível em texto simples.

## Alterações da versão 1.2

- o status de cancelamento passa a usar “Desmarcada pelo Paciente”;
- ao cancelar uma consulta, o atendente deve selecionar se a solicitação partiu da Clínica ou do Paciente;
- cancelamentos solicitados pela clínica recebem o status “Desmarcada pela Clínica”;
- ao salvar uma remarcação, o atendente também informa se ela foi solicitada pela Clínica ou pelo Paciente;
- cada cancelamento e remarcação preserva origem, atendente, data/hora do registro e horários anterior e novo;
- a tela de Consultas apresenta indicadores separados por tipo e origem;
- o backup em Excel inclui a aba “Movimentacoes Agenda” e os totais estatísticos no Resumo.

## Alterações da versão 1.1

- o check-in agora grava e confirma a consulta no banco antes de informar sucesso na tela;
- após o check-in, o paciente recebe a situação “Aguardando Atendimento” e entra na Fila de Atendimento;
- a atualização parcial de uma consulta preserva integralmente os dados já salvos no cadastro do paciente;
- consultas desmarcadas a pedido do paciente recebem a situação curta “Desmarcado pelo Paciente” e permanecem identificadas no histórico;
- a fila, a agenda e as validações de horários reconhecem tanto o novo rótulo quanto situações antigas de cancelamento.

## Alterações da versão 1.0

- restaurada a tela de Intervalos de consulta com Início, Término e Intervalo lado a lado para cada especialidade;
- horários de início e término são configurados em passos de 30 minutos;
- os horários disponíveis passam a respeitar o período e o intervalo configurados, sem ultrapassar o término;
- Agenda do Dia passa a refletir a configuração de horários de cada especialidade e preserva consultas antigas fora do período atual;
- no Agendamento e na Agenda do Dia, horários de intervalo ou em que o profissional não atende permanecem visíveis, porém bloqueados para marcação;
- configurações antigas que gravavam apenas a duração são migradas automaticamente para o novo formato, preservando os dados existentes;
- a numeração das próximas versões seguirá 1.1, 1.2, 1.3 e assim sucessivamente; após 1.9, seguirá 2.0, 2.1 e demais versões.

## Histórico da numeração anterior

### Versão 123

- bloqueios de agenda passam a integrar o estado persistente gravado no banco;
- bloqueios continuam visíveis após reinicialização e novo login;
- cada bloqueio ativo pode ser desbloqueado mediante motivo obrigatório;
- bloqueio e desbloqueio ficam registrados na auditoria de consultas e agenda;
- a busca superior localiza pacientes e consultas e abre o módulo correspondente.

### Versão 124

- controles financeiros do Check-in compactados;
- botões “Check-in sem pagamento” e “Confirmar pagamento” menores e com texto ajustável;
- colunas redimensionadas para eliminar a barra horizontal em telas de desktop.

### Versão 125

- campos “E-mail” e “Data de nascimento” restaurados no cadastro e na edição de pacientes;
- dados novamente carregados da tabela estruturada de pacientes no Supabase;
- busca de pacientes preparada para localizar também pelo e-mail cadastrado.

## Configuração da Vercel e do banco

Siga [Implantação da Vivaclin Saúde 9.6.0](PRODUCAO.md). As orientações de criação das tabelas abaixo são para instalação nova e isolada com dados fictícios. A versão 9.6.0 utiliza a estrutura de produção existente.

Em um banco local novo, use `supabase/schema.sql` e `supabase/schema_structured.sql` e provisione o Master segundo o processo seguro da clínica. Para o banco existente, preserve as configurações e usuários atuais. Qualquer ajuste de SQL ou de permissões em produção passa por autorização e teste prévios. Mantenha segredos e chaves fora do GitHub. O esquema utiliza
valores booleanos (`true`/`false`) nos campos de ativação e primeiro acesso e
converte automaticamente bancos antigos que ainda utilizem `1`/`0`.

A versão 100 corrige especificamente o erro PostgreSQL `42804` no campo
`auth_users.active`. Não execute um arquivo antigo que utilize `1` ou `0` nos
campos `active` e `must_change_password`: no Supabase, esses campos devem receber
`true` ou `false`. Ao final da criação, o script também solicita a atualização
imediata do catálogo da API REST do Supabase.

Se o login não conseguir acessar o banco, a tela informa uma referência segura:

- `DB-01`: variáveis do Supabase ausentes;
- `DB-02`: chave de servidor recusada ou chave pública utilizada;
- `DB-03`: confira o projeto configurado e a disponibilidade do esquema;
- `DB-04`: URL inválida ou banco inacessível;
- `DB-05`: outra falha inesperada; consulte os logs da Vercel;
- `DB-06`: consulta recusada; confira se a chave secreta pertence ao mesmo projeto da URL;
- `DB-07`: confira o projeto e os privilégios da chave de servidor.
- `DB-08`: confira a restrição de perfis no esquema e o perfil solicitado.

Na versão 101, a implantação pelo Sites também passou a validar e aplicar a sequência
completa das migrações D1 de autenticação. A migração de reparo
`0004_complete_auth_bootstrap.sql` recria, de forma idempotente, as cinco
tabelas obrigatórias. Desde a versão 3.1, nenhum usuário ou segredo é embutido nas migrações.

A versão 102 corrige a compilação do Worker no GitHub/Vercel: o código não
depende mais do tipo global `D1Database`, que não existe no ambiente TypeScript
do Next.js. O banco D1 continua sendo utilizado no Sites por meio de uma
interface compatível própria; não foi substituído por `IDBDatabase`.

## Configuração do domínio no Resend

Para o subdomínio `acesso.vivaclinsaude.com.br`:

1. Mantenha **Enable Sending** ativado.
2. Mantenha **Enable Receiving** desativado.
3. Deixe a tela de registros do Resend aberta.
4. Em outra aba, abra o administrador DNS de `vivaclinsaude.com.br`.
5. Se o DNS estiver na Vercel, use
   **Domains → vivaclinsaude.com.br → DNS Records**.
6. Cadastre os três registros obrigatórios exibidos pelo Resend:
   - **DKIM — TXT**;
   - **SPF — MX**, com prioridade `10`;
   - **SPF — TXT**.
7. Use o botão de copiar de cada registro no Resend. Não copie valores de
   imagens ou prints que apareçam abreviados com `[...]`.
8. No DNS principal, os nomes podem aparecer como:
   - `resend._domainkey.acesso`;
   - `send.acesso`.
9. Aguarde a propagação e clique em **Verify DNS Records** no Resend.

O registro **DMARC** é opcional nesta etapa e pode ser configurado depois.

## Fluxo de acesso

1. O administrador cadastra nome, perfil e e-mail válido.
2. O usuário recebe o link, o login e a senha provisória.
3. O login com a senha provisória cria uma sessão restrita à troca obrigatória.
4. O usuário cria a nova senha diretamente, sem confirmação por e-mail.
5. Se esquecer a senha, somente o Administrador pode gerar uma nova senha provisória.
6. Usuários inativados têm o acesso e as sessões bloqueados.

## Build e implantação

- Vercel: `npm run build:vercel`
- Sites: `npm run build`
- Instalação na Vercel: `npm ci --include=dev --no-audit --no-fund`
- Instalação local reproduzível: `npm ci` (com o `package-lock.json` incluído)
- Passo a passo de produção: consulte `PRODUCAO.md`.

O arquivo `vercel.json` já direciona a Vercel para o build Next.js e não exige
configuração manual da pasta de saída. Se uma configuração antiga do projeto
sobrescrever esse comando e executar `npm run build`, o script também detecta
automaticamente a Vercel pelas variáveis da plataforma ou pelo caminho
`/vercel/path0` e produz a pasta `.next`. O build só termina com sucesso depois
de confirmar a existência de `.next/routes-manifest.json`, exatamente o arquivo
exigido pela Vercel. O log correto da versão 3.3 contém estas duas linhas:

```text
Vivaclin deploy source v3.3: Next.js/Vercel target confirmed.
Vivaclin deploy source v3.3: .next/routes-manifest.json verified.
```

Se o log mostrar `vinext build` ou não contiver `v3.3`, a Vercel está implantando
outro commit, outra branch ou outra pasta raiz. A versão 3.3 também detecta a
Vercel pelas variáveis oficiais da plataforma e pelos caminhos `/vercel/*`,
inclusive quando o painel sobrescreve o comando do `vercel.json`. Nesse caso, selecione a branch
`homologacao`, deixe **Root Directory** na raiz do repositório e faça um novo
deploy sem reutilizar o cache.
