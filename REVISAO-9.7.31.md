# Vivaclin — revisão 9.7.31 (28/12/2026)

Base: revisão 9.7.30 íntegra. Escopo: grade semanal completa e filtros da Agenda do Dia, tomando o comportamento observado na agenda da Dra. Danielle como referência.

## Correção
- A grade semanal anterior montava a coluna de cada dia a partir de horários marcados e agendamentos existentes. Um dia sem horários marcados desaparecia da grade; um bloqueio real poderia não ser apresentado fora das janelas marcadas.
- A grade de exibição agora é comum às sete (ou cinco) colunas. É gerada a partir do intervalo da configuração semanal do profissional e do início/fim das especialidades ativas. Por exemplo, uma configuração de 30 minutos e expediente de 08h às 19h produz 22 horários, de 08h a 18h30, inclusive em dias sem disponibilidade. Mantêm-se as marcações legadas e os inícios históricos fora da grade; horários extras não se tornam disponíveis só por serem exibidos.
- O alinhamento das linhas usa CSS subgrid: consultas longas, consultas simultâneas e rótulos de modalidade não deslocam os horários nas outras colunas. A seleção cumulativa dos filtros conserva a posição e tamanho dos espaços omitidos. Nenhum filtro selecionado volta a mostrar todos os estados.
- Disponível (azul): somente horários efetivamente livres nas regras de agendamento anteriores; consulta (verde): ocupada em qualquer modalidade e com o rótulo correspondente; bloqueado (laranja): bloqueio real cadastrado; passado (lilás); indisponível (cinza): sem janela válida, sem modalidade ativa ou fora da disponibilidade. Um horário não configurado não vira bloqueio cadastrado.
- Filtros: Disponível, Consulta, Bloqueado, Passado, Indisponível; filtros individuais, combinados ou limpos. Mantida a modalidade Todas/Presencial/Teleconsulta, sem liberar horários de outra modalidade.
- Alteração de apresentação para todos os profissionais. Não copia a configuração da Dra. Danielle para a Dra. Juliana, não altera dias, intervalos, consultas, bloqueios ou disponibilidade registrada. Caso a agenda da Dra. Juliana tenha dias desmarcados na configuração, estarão visíveis como indisponíveis, e somente uma configuração expressamente salva pelo administrador poderá liberá-los.
- Preservadas as demais funcionalidades, os módulos e correções das revisões anteriores.

## Validação
- 38 testes direcionados aprovados: grade completa, filtros cumulativos, datas sem janelas, horários históricos fora da grade, preservação do estado, agendamento e concorrência, integração pública e modalidades.
- Compilação Next.js 16.5.1 (Webpack), TypeScript e 37/37 páginas geradas. BUILD_ID: QWfgnyspa7K51DlK-g5nt. Fonte Geist local do próprio Next.js usada apenas para a compilação isolada.
- Atualizado o teste de navegador preexistente para conferir grade completa, indisponíveis e posição das células antes/depois dos filtros. O script teve sintaxe validada; teste visual/navegação não executado porque o binário Chromium não está instalado no ambiente. Aceite visual manual em navegador moderno com suporte a CSS subgrid, como o Edge utilizado pela clínica.
- Banco de dados de produção não acessado; APIs, migrações, credenciais e lógica de disponibilidade da reserva preservadas. Sem publicação.

## Homologação
1. Selecionar a Dra. Juliana, semana 04–10/01/2027, Todas as modalidades, sem filtros de situação. Conferir a grade completa e os agendamentos existentes.
2. Selecionar somente Disponível: ver horários realmente livres, nas posições originais. Em seguida, selecionar somente Consulta: ver agendados, com modalidade. Selecionar Disponível + Consulta em conjunto. Conferir Bloqueado, Passado e Indisponível. Limpar filtros para retornar à grade completa.
3. Conferir a agenda da Dra. Danielle no mesmo período: verificar que o padrão visual e as janelas cadastradas foram preservados.
4. Se os dias da Dra. Juliana mostrarem horários cinza, confirmar os dias/horários pretendidos em Configurar agenda e só salvar a disponibilidade real. O código não presume que dias não configurados estão livres.
5. Após aceite, revisar as diferenças de código e seguir o fluxo habitual GitHub Desktop → Commit → Push → Vercel, mantendo o banco Supabase existente.
