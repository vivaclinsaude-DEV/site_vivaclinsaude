# Vivaclin — revisão 9.7.32 (28/12/2026)

Base: pacote de fonte para publicação 9.7.31. Escopo: Agenda do Dia e classificação fiscal de Fácil Consulta, conforme print e vídeo de homologação.

## Alterações
- Células ocupadas do calendário semanal mostram apenas "Presencial" ou "Tele-Consulta", sem prefixo visual "Agendado" ou "Ocupado". O estado de ocupação, acessibilidade, detalhamento, filtros, cores e bloqueio de sobreposição continuam preservados.
- Para a Dra. Danielle e a Dra. Juliana, ao selecionar Fácil Consulta ativo, a marcação passa a oferecer Clínica ou Externa dentro do mesmo convênio, independentemente da ativação do convênio legado Consultas Externas.
- Clínica permanece como padrão para operador com autorização de agendamento. Consulta Clínica mantém preço, recebimentos, faturamento e repasse da clínica. Externa mantém o nome Fácil Consulta, vincula a identidade fiscal da médica através do identificador já existente, utiliza o fluxo de entrada e recebimento fiscal individual, não entra na receita, nos repasses nem nas faturas da clínica. A médica sem autorização para agendamento clínico mantém o acesso somente às próprias consultas externas.
- A validação no servidor exige convênio ativo, médica elegível, perfil autorizado e identificador fiscal único. Classificação histórica, titularidade e identidade fiscal não podem ser reescritas por edição comum ou adulteração da requisição. Retornos gratuitos novos de Fácil Consulta não geram conta fiscal externa. Consultas Externas legadas permanecem reconhecidas.
- Atualizado manual interno. Nenhum valor de imposto, taxa ou alíquota foi criado ou alterado; preservado o mecanismo de apuração individual já existente.

## Validação
- 30 testes específicos aprovados, incluindo modalidades, grade, filtros, regras de agendamento, classificação, recarga, convênio inativo, opção sem o convênio legado ativo, titularidade, recebimento individual e exclusão de faturamento da clínica.
- Na suíte ampliada, 134 de 141 testes passaram; 7 falhas também reproduzidas no pacote-base 9.7.31: uma expectativa de justificativa de ajuste de taxa de cartão e seis expectativas textuais legadas do componente de agenda/workflow/permissões. Não foram tratadas fora do escopo.
- Build Next.js 16.5.1 (Webpack) aprovado, TypeScript aprovado, 37/37 páginas estáticas geradas, BUILD_ID KXWWrZvtQAAtftP9c4nrU. Compilação isolada com fonte Geist local do próprio Next.
- Aceite visual e operacional no navegador ainda pendente. Não foi acessado nem modificado banco de produção. Nenhuma migração, alteração de esquema, credencial, dependência ou publicação.

## Homologação
1. Abrir a Agenda do Dia. Nos horários marcados, verificar Presencial/Tele-Consulta; combinar os filtros já existentes.
2. Com perfil administrativo, abrir uma nova consulta da Dra. Juliana ou Dra. Danielle, selecionar Fácil Consulta e Clínica; conferir o valor e repasse calculados. Usar dados fictícios na homologação.
3. Selecionar Externa, conferir que Fácil Consulta permanece selecionado e que o valor da clínica dá lugar ao controle fiscal. Agendar e conferir o detalhe com a classificação Externa.
4. Com a conta titular da médica, confirmar o recebimento pelo fluxo normal de check-in/Financeiro e conferir a titularidade. Conferir que o valor não integra o recebimento/repasse/fatura da clínica nem o da outra médica.
5. Confirmar consulta Clínica do mesmo convênio no fluxo normal e que consulta externa legada continua reconhecida.
6. Após aceite, aplicar somente os arquivos de fonte pelo fluxo habitual GitHub Desktop → Commit → Push → Vercel, sem importar banco, aplicar migração ou alterar configuração Supabase.
