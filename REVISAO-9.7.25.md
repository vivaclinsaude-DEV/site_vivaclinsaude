# Revisão 9.7.25 — fonte consolidada para homologação

## Correções
- A vigência da tabela Particular de Gastroenterologia, Reumatologia e Geriatria usa a data da consulta, não a data em que foi marcada. O parâmetro anterior de data de marcação permanece na assinatura para compatibilidade.
- Editar uma regra existente modifica o mesmo ID, inclusive quando se altera a data de início. Mantém o status ativo/inativo. Uma vigência adicional é criada somente em "Adicionar regra".
- A verificação de duplicidade desconsidera a própria regra e regras inativas; datas de início, condições de cadastro, profissionais, serviços e especialidades distintos são permitidos. A ativação de uma regra que conflita com outra ativa é bloqueada.
- Conflitos já presentes ficam sinalizados na lista; nenhuma das regras conflitantes é excluída. Enquanto houver empate de critérios, permanece a primeira regra na ordem cadastrada. A regularização é manual por inativação ou ajuste de critérios.
- O catálogo inicial continua trazendo as faixas padrão já previstas. Após uma gravação explícita do catálogo, as regras gravadas prevalecem, sem recriar faixas padrão editadas/inativadas. Valores padrão não foram reajustados no código.
- A gravação confirma as regras persistidas no snapshot, preservando os outros campos. Nenhuma migração SQL.
- Mantida a prioridade já existente: especialidade específica antes da geral; dentro do escopo escolhido, profissional específico antes do geral, serviço específico antes do geral, vigência mais recente e, em caso de mesma vigência, condição de cadastro mais específica elegível. Campo de cadastro em branco permite qualquer data de cadastro, mas não sobrepõe uma condição mais específica elegível.

## Validação local
24 testes isolados aprovados (17 existentes em public-booking e 7 novos em pricing-rules-9725), via Node 24.24 com resolução de imports TypeScript locais.
Cobertura: edição do ID, data e valor; status; persistência/reabertura; prevenção de duplicidade e reativação; conflitos preexistentes; faixas padrão; data da consulta versus marcação; cadastro em branco; prioridades; convênio e retorno; preservação de dados no merge do snapshot.
Não houve build completo Next.js, checagem integral TypeScript/TSX, teste de navegador, Windows ou integração com Supabase. O pacote é fonte, não inclui build executável. APP_RELEASE/package.json continuam 9.7.0 por serem a identificação da família de versões.

## Homologação manual (base sintética)
1. Abrir Configurações > Valores e descontos. Filtrar Particular e a especialidade desejada.
2. Inativar apenas as regras ativas conflitantes que não devem prevalecer; preservar as regras históricas necessárias. Não excluir registros.
3. Editar a regra geral da especialidade prevista para 01/01/2027: R$ 300,00, cadastro original em branco. Caso não exista essa faixa, adicionar uma nova. Se houver condições de cadastro ou profissionais específicos com preço distinto, revisá-los conforme a política comercial pretendida.
4. Verificar que salvar a edição não aumenta a quantidade de regras; recarregar a página e confirmar data, valor e status.
5. Em nova marcação/agenda, testar atendimento em 31/12/2026 e 05/01/2027 (marcado em dezembro): com uma faixa antiga R$ 200,00 e a nova faixa R$ 300,00, verificar os respectivos valores. Repetir para as três especialidades e cadastros diferentes. Não confirmar consultas fictícias em produção.
6. Conferir uma consulta antiga e o valor de um convênio; sem mudança automática.
7. Após homologação técnica e manual, publicar pela integração GitHub/Vercel usual, mediante autorização específica. Preservar o banco e as configurações/credenciais existentes. Este pacote não contém alteração automática dos dados de produção.

Base: Vivaclin-9.7.25-fonte-publicacao.zip (integridade do arquivo anterior verificada). Não houve acesso ou publicação em produção.
