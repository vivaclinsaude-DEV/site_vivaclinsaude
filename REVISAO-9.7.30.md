# Vivaclin — revisão 9.7.30 (28/12/2026)

Base: revisão 9.7.29 íntegra. Escopo exclusivo: apresentação unificada da Agenda do Dia.

## Agenda
- A semana abre com Todas as modalidades, por profissional. Os horários e agendamentos presenciais e on-line passam a aparecer conjuntamente, indicando "Agendado · Presencial" ou "Agendado · Teleconsulta (on-line)". Outras modalidades já cadastradas também podem ser identificadas.
- O filtro de modalidade enfatiza as consultas correspondentes; o restante das consultas continua identificado e ocupado. A disponibilidade não depende do filtro. As continuidades das consultas que ocupam mais de uma célula da grade também são identificadas como ocupadas. Consultas antigas com início simultâneo são visíveis no calendário semanal.
- Quando existe horário livre, abre-se a marcação com a modalidade selecionável no formulário e os dados de data, hora e profissional preservados. A modalidade padrão é Presencial se ativa; caso contrário, a primeira modalidade ativa.
- Permanecem os cinco filtros de situação (Disponível, Consulta, Bloqueado, Passado e Indisponível), cores, navegação semanal, mês/ano, semana completa/dias úteis, impressão, bloqueio/desbloqueio, abas Agenda/Dia/Consultas/Notificações e ações de consulta.
- O filtro de modalidade é comum às três visualizações de agenda. Na lista de consultas do período e na lista do dia de todos os profissionais, ele filtra os registros; na grade e no dia de um único profissional, as consultas de outras modalidades continuam ocupadas.
- Configurar agenda deixa de separar presencial/on-line: continua utilizando a disponibilidade compartilhada da 9.7.29. Preserva a união das janelas já cadastradas de cada profissional e os intervalos efetivamente configurados. Só uma ação explícita de Salvar atualiza os dois registros de configuração daquele profissional, pelo mecanismo de gravação existente. Dias sem grade configurada não são abertos automaticamente.
- Nenhuma mudança nos serviços de agenda, regras de preços, financeiro, API, estrutura de dados, SQL, migrações ou cadastros. Mantém-se o bloqueio de sobreposição no servidor e no Portal do Paciente validado na revisão anterior.

## Validação
- 42 testes aprovados: apresentação unificada (rótulos, filtro, conservação individual), agenda, concorrência, agendamento público e financeiro.
- Next.js 16.5.1 (Webpack), TypeScript e 37/37 páginas geradas. BUILD_ID local: mQxccwBhlZvlGmyC6Htrv. Fonte Geist local do próprio Next.js usada somente para validar a compilação sem acesso à rede externa.
- Teste visual interativo não executado: neste ambiente o executável do Chromium não está disponível, embora exista o script de inicialização. Homologação visual manual necessária.
- Código-fonte para homologação; sem conexão com Supabase de produção, publicação, alteração de credenciais ou dados.

## Aceite sugerido
1. Selecionar Dra. Juliana, semana de 4–10/01/2027. Verificar que as consultas das duas modalidades aparecem na mesma grade e identificam a modalidade, inclusive a continuidade de consultas mais longas.
2. Selecionar Presencial e Teleconsulta separadamente, verificando que horários ocupados na outra modalidade permanecem visíveis e sem opção de novo agendamento.
3. Testar os cinco filtros de situação individualmente, combinados com o de modalidade; retornar a Todas as modalidades. Conferir abas Dia, Consultas e funcionalidades de impressão e bloqueio/desbloqueio.
4. Comparar a agenda da Dra. Danielle e confirmar suas janelas e intervalos previamente cadastrados. Caso os demais dias da Dra. Juliana ainda não tenham configuração, verificar Configurar agenda, selecionar os dias/horários conforme a disponibilidade real e salvar explicitamente.
5. Com dados sintéticos, clicar em horário livre, escolher a modalidade, concluir uma marcação e conferir ocupação na agenda unificada e indisponibilidade nas duas modalidades do Portal do Paciente.
6. Após homologação, revisar o código no GitHub Desktop e publicar pelo fluxo habitual Commit/Push/Vercel, sem restaurar ou substituir o banco Supabase existente.
