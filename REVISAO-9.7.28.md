# Vivaclin – revisão 9.7.28 (27/12/2026)

Base: pacote íntegro 9.7.27-fonte-publicacao, preservando a correção anterior de vigência percentual.

## Escopo
- Portal Vivaclin (administrativo), agendamento público e acesso do paciente passam a usar a mesma estrutura visual e o mesmo logotipo original da clínica no alto da área escura.
- Painel direito baseado no login administrativo: fundo claro, abas dos portais, tipografia, campos e botões unificados. Permanecem as funções próprias de cada tela: e-mail/senha administrativa, CPF/senha do paciente, cadastro, seleção de especialidade/profissional/modalidade, horários e acesso à área do paciente.
- Painel esquerdo com o mesmo banner original das médicas, contraste e legibilidade preservados. Em telas estreitas, a ordem é logotipo/título, painel funcional e banner; não há altura fixa que corte controles. A grade de horários adapta-se a telas pequenas.
- Para novos agendamentos pelo Portal do Paciente, somente Du Benefícios e Tríade Calistenia podem ser selecionados como convênios, se cadastrados e ativos. O Particular continua disponível. A comparação aceita variações de maiúsculas/acentos/espaços; nomes antigos como Ducash e Tríade não são tratados automaticamente como os novos nomes. O catálogo, a cotação pública e a gravação no servidor aplicam a restrição. Os demais convênios continuam disponíveis aos usuários internos segundo as regras já existentes; nenhum cadastro ou histórico é excluído.
- Não houve mudança em migrações, credenciais, banco de dados, site institucional ou produção.

## Validação
- Next.js 16.5.1 (Webpack), compilação, TypeScript e 37/37 páginas geradas com sucesso. BUILD_ID de teste: rdnxVDLzE3lLsfYOMiWWn. Fonte Geist local do próprio Next.js usada na compilação isolada, sem alterar tipografia do código entregue.
- 40 testes direcionados aprovados: catálogo, preços/vigência, portal, guardas do agendamento, convênio fiscal e estrutura compartilhada.
- Tentativa de teste visual automatizado bloqueada porque o executável Chromium não está presente no ambiente. A responsividade foi implementada e verificada estruturalmente, mas deve ser conferida manualmente.
- Sem integração com Supabase real. ZIP de fonte para homologação/publicação, não inclui node_modules, .next, credenciais ou dados pessoais.

## Homologação
1. Em ambiente isolado, conferir as três telas com computador, tablet e celular. Verificar logotipo no alto, abas, contraste, largura e ausência de rolagem horizontal; usar também a etapa dos horários.
2. Conferir login administrativo por e-mail e acesso do paciente por CPF, cadastro e retorno ao agendamento sem perda da escolha efetuada.
3. Em novo agendamento, selecionar Convênio. Conferir que apenas Du Benefícios e Tríade Calistenia ativos aparecem; Particular permanece disponível. Confirmar o valor conforme a tabela vigente da data da consulta. Conferir que os demais convênios continuam disponíveis na marcação interna.
4. Após aceite, aplicar ao repositório GitHub Desktop, revisar alterações, Commit e Push ao fluxo conectado à Vercel. Não substituir ou restaurar banco de produção.
