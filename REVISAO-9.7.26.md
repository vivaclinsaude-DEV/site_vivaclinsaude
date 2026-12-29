# Revisão 9.7.26 — regras de valores e descontos

Base: Vivaclin-9.7.25-consolidada-fonte-publicacao.zip (SHA-256 verificado).
Escopo: Configurações > Valores e descontos, incluindo a gravação do catálogo quando se altera o nome de um convênio.

## Problemas e correções
- O aviso anterior "Já existe uma regra para os critérios e a vigência informados" foi observado no print informado. A revisão consolidada distingue regra ativa de inativa: uma regra inativa com os mesmos critérios não impede cadastrar outra ativa (com valor igual ou diferente).
- O filtro "Inativas" pode ocultar uma regra recém-cadastrada, que nasce ativa. Após confirmação de gravação, o sistema ajusta somente os filtros incompatíveis, revela a regra gravada, realça o registro e mostra confirmação persistente junto ao formulário. Erros aparecem no mesmo local e no aviso existente. A lista exibe regras ativas da data da vigência quando há conflito efetivo.
- O administrador pode excluir individualmente uma regra inativa pelo botão Excluir, após confirmação com convênio, especialidade, profissional, valor, vigência e restrição de cadastro. A regra ativa só pode ser excluída após inativação. Não há exclusão automática ou coletiva.
- Uma faixa padrão excluída não reaparece ao recarregar. A última regra do catálogo não pode ser removida para evitar a reintrodução das faixas padrão de um catálogo vazio. Não se exclui um identificador ambíguo.
- O catálogo é persistido explicitamente para evitar que uma gravação automática pendente restaure regras excluídas. O fluxo de renomear convênios mantém as regras associadas por meio de gravação explícita das duas configurações.
- O rótulo "Revisão 9.7.26" no cabeçalho de Valores e descontos distingue visualmente esta entrega das anteriores.
- Mantida a correção 9.7.25: vigência pela data da consulta, edição sem criar regra duplicada, prioridade das regras específicas, histórico de atendimentos. Nenhuma migração SQL ou alteração de credenciais. Mantida a identificação de família interna 9.7.0.

## Validação técnica
32 testes direcionados aprovados (24 anteriormente existentes e 8 testes específicos da revisão). Checagem completa de TypeScript sem emissão: aprovada.
Build Next.js 16.5.1 (Webpack) concluído: TypeScript aprovado, 37/37 páginas geradas, manifesto de rotas e BUILD_ID presentes. A compilação local utilizou a fonte Geist local do próprio Next.js para evitar dependência externa do Google Fonts, sem modificar o código de fonte incluído no pacote. Dependências locais compatíveis com o projeto. O ZIP é de código-fonte, não contém o build executável.
Os testes utilizam dados fictícios; não houve conexão com o Supabase de produção, exclusão de dados reais, nem publicação no GitHub/Vercel. Não houve ensaio integrado com o banco ou homologação no navegador nesta revisão.

## Teste manual recomendado
1. Extrair o ZIP de fonte e usar a rotina local de homologação isolada.
2. Abrir Configurações > Valores e descontos. Confirmar o texto "Revisão 9.7.26".
3. Filtrar Particular e Reumatologia, status Inativas. Com a regra equivalente de R$ 200,00 inativa, adicionar regra de R$ 300,00 a partir de 01/01/2027, cadastro em branco, todos os profissionais. Se ainda existir outra ativa com os mesmos critérios/vigência, o sistema deve informar e exibir a lista de ativas.
4. Conferir a confirmação do cadastro e a visualização automática da regra ativa. Recarregar a página.
5. Filtrar as inativas. Excluir um registro de teste, confirmar e recarregar; ele não deve reaparecer. Conferir que as demais regras continuaram cadastradas.
6. Testar a nova marcação em 05/01/2027 e conferir uma consulta anterior e convênio. Garantir que nenhuma regra específica elegível de preço diferente está concorrendo com a regra geral de R$ 300,00.
7. Após homologação, seguir o fluxo GitHub Desktop → commit → push → Vercel, mediante autorização. Recarregar a página do sistema e conferir a revisão 9.7.26 antes de regularizar as regras reais. Não excluir regras históricas necessárias para precificação de novos atendimentos em datas anteriores.
