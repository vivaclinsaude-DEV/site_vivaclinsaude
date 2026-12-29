# Vivaclin — revisão 9.7.29 (28/12/2026)

Base: pacote íntegro 9.7.28-fonte-publicacao. Escopo exclusivo: lançamentos do demonstrativo societário e disponibilidade da agenda.

## Financeiro
- O botão Adicionar lançamento passa a gravar diretamente no servidor, sem depender de Salvar valores. A competência é determinada pela data de vencimento, inclusive quando difere da competência aberta.
- Exemplo: CEMIG – REF. DEZ/2026, R$ 102,66, vencimento 11/01/2027. Ao lançar na tela de dezembro, o registro fica gravado na competência janeiro/2027 como pendente; após sucesso, a tela acompanha a nova competência.
- Lançamentos novos têm situação pendente/vencido/confirmado, filtro por situação e ordenação por vencimento. Despesas têm a ação Confirmar pagamento; receitas e aportes, Confirmar recebimento.
- A baixa registra a data efetiva, o usuário autenticado e o instante de confirmação. A competência de vencimento permanece inalterada; o fluxo de caixa realizado considera o mês da baixa efetiva. Pendências não entram como caixa realizado. Não é possível confirmar duas vezes ou excluir/editar diretamente uma baixa confirmada nova.
- A autorização usa os perfis de gestão já habilitados no demonstrativo (Administrador, Master e Gerente), pois não foi identificado um perfil separado chamado Financeiro. Nenhuma permissão de outros perfis foi ampliada.
- Registros anteriores sem situação de baixa explícita permanecem históricos, com seu tratamento financeiro original. Não foram inventadas datas, confirmações ou responsáveis históricos. A edição de pendências com mudança de mês é atômica e a revisão concorrente evita sobrescrita de estado.

## Agenda
- Disponibilidade comum por profissional para atendimento presencial e on-line. Uma consulta, independentemente da modalidade, impede qualquer novo agendamento que se sobreponha ao seu período. O horário ocupado não aparece como disponível nas duas modalidades.
- A grade utiliza o intervalo salvo em Configurar agenda (ex.: 30 minutos, 08:00, 08:30, 09:00); duração real da consulta/retorno continua sendo considerada nos conflitos.
- As janelas anteriormente marcadas nas duas modalidades são reunidas, sem abrir horários fora delas; se houver intervalos distintos, prevalece o intervalo configurado para on-line. Uma nova gravação da configuração aplica a mesma grade às duas modalidades.
- A validação está presente na agenda administrativa, no fluxo de marcação, no agendamento público e no servidor. Cancelamentos que não bloqueiam agenda liberam novamente a disponibilidade, desde que não haja outro bloqueio ou consulta conflitante.
- Nenhuma consulta histórica foi movida ou excluída.

## Validação técnica
- 57 testes direcionados aprovados (financeiro, agenda, conflitos, portal, preços e regressões das revisões anteriores).
- Next.js 16.5.1 (Webpack), TypeScript e 37/37 páginas geradas. BUILD_ID local: FCgt1BMJW7jKdZYT29j1j. Fonte Geist local do Next.js utilizada no build isolado, sem alterar a tipografia do código entregue.
- Não houve teste visual manual ou integração com o Supabase de produção. Validação local com dados sintéticos. Nenhuma migração SQL, alteração de credenciais ou publicação realizada.
- ZIP de fontes, sem node_modules, .next, arquivos de ambiente ou dados de pacientes.

## Homologação manual
1. No Financeiro > Visão geral > Demonstrativo societário > Lançamentos, abrir dezembro/2026 e lançar a despesa CEMIG do exemplo acima. Verificar a competência janeiro/2027, recarregar a página e confirmar a persistência.
2. Confirmar pagamento com um usuário autorizado, usando a data efetiva (não futura), e verificar situação, data, responsável e reflexo na competência da baixa. Testar que não pode confirmar novamente.
3. Configurar a agenda da Dra. Juliana com o intervalo de 30 minutos e comparar horários livres de presencial e on-line. Marcar consulta de teste on-line às 14h de 05/01/2027 em um horário configurado e conferir indisponibilidade nas duas modalidades; repetir em sentido inverso e testar cancelamento. Verificar o Portal do Paciente e o bloqueio por sobreposição de duração.
4. Homologar com dados sintéticos. Após aceite, revisar os arquivos no repositório e usar Commit e Push no fluxo GitHub/Vercel habitual. Preservar o banco existente.
