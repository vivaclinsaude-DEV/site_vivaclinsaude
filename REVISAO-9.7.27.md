# Revisão 9.7.27 — convênios com desconto percentual sobre a tabela vigente

Base: Vivaclin-9.7.26-fonte-publicacao.zip, SHA-256 verificado.

## Regra comercial
As regras percentuais de convênio usam o preço particular da especialidade ou serviço vigente na data do atendimento, não na data da marcação.
Exemplo (25%): tabela R$ 200,00 até 31/12/2026 → R$ 150,00; tabela R$ 300,00 a partir de 01/01/2027 → R$ 225,00. O percentual é o percentual configurado no convênio, não um percentual fixado no código.
A faixa de preço particular considera a especialidade, profissional, vigência e, quando configurada, a condição elegível de cadastro do paciente. A regra "Especialidades médicas" aplica-se às especialidades médicas, não à Psicologia, Nutrição ou Estética. Para a estética, utiliza-se o serviço/profissional e a tabela particular fixa vigente, com cálculo em centavos. Desconto individual já concedido em marcação particular não é base do desconto contratual.
Valores fixos do convênio e retorno gratuito permanecem como antes. A regra de fallback anteriormente usada para convênios sem regra de valor/percentual foi mantida para não reajustar contratos não configurados. Cada regra de percentual também respeita a própria vigência e prioridade de especialidade/profissional.
Uma regra antiga pode continuar ativa para atendimento em datas anteriores à nova vigência; a regra mais recente do mesmo escopo prevalece a partir da respectiva data.

## Implementação
- Removida a exclusão indevida dos reajustes particulares do cálculo percentual.
- Marcação e Portal do Paciente utilizam o mesmo resolvedor. O servidor valida o preço de novas marcações percentuais e de alterações explícitas dos critérios/data; as estimativas e confirmações do portal usam o mesmo cálculo.
- Em consultas registradas, alterações de status e outras que não modificam a base comercial mantêm o preço acordado. Não há reprocessamento de consultas já registradas. A edição que troca data, plano, especialidade ou profissional exige uma nova cotação para os convênios não estéticos; preservadas as proteções anteriores de consultas particulares e serviços estéticos registrados.
- A tela informa o valor particular utilizado para o cálculo e identifica a revisão 9.7.27. Mantidas as melhorias da 9.7.26 de edição e exclusão de regras.
- Nenhuma alteração em migrações, credenciais, publicação ou Supabase de produção.

## Validação
- 9 novos testes aprovados, incluindo SQLite em memória para rejeitar cotação antiga em uma nova marcação e preservar o valor de uma consulta já agendada; fronteira de datas, marcação antecipada, especialidades médicas, Psicologia, Nutrição, estética, condições de cadastro/profissional, valores fixos, retorno, arredondamento e portal.
- Conjunto direcionado: 49/50 aprovados (inclui os nove novos). Teste de guarda do fluxo de configurações alterado: aprovado (1/1).
- Uma falha do teste "a classificação externa exige vínculo à médica habilitada" foi reproduzida isoladamente na base intacta 9.7.26 e não foi corrigida nesta entrega para não ampliar o escopo.
- TypeScript sem emissão aprovado. Build final Next.js 16.5.1 Webpack concluído, TypeScript aprovado e 37/37 páginas geradas; manifesto de rotas e BUILD_ID verificados. A fonte Geist local do próprio Next.js foi utilizada na compilação de homologação para evitar dependência externa. Sem modificação do código tipográfico publicado.
- Sem teste integrado no Supabase ou homologação manual do navegador. ZIP contém código-fonte para publicação, não o build executável.

## Homologação
Em ambiente local isolado, cadastrar ou conferir a faixa anterior particular R$ 200,00 e faixa nova R$ 300,00 a partir de 01/01/2027 para cada especialidade pertinente. Manter as faixas antigas que ainda devem valer para datas anteriores. Conferir as regras específicas por profissional/cadastro. Selecionar convênio de teste com 25% e conferir: marcação antecipada para 31/12/2026 R$ 150,00 e para 05/01/2027 R$ 225,00. Repetir para serviço estético com regras próprias. Conferir o valor fixo do IPSM e uma consulta anterior já registrada. Após aceite, publicar pelo fluxo habitual GitHub Desktop → Commit → Push → Vercel com autorização específica.
