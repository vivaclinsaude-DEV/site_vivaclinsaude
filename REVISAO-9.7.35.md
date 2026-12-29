# Vivaclin — revisão 9.7.35 (28/12/2026)

Base: revisão 9.7.34. Escopo: relatório diário para emissão de notas fiscais pela contabilidade.

- Financeiro > Notas fiscais (Master, Administrador e Gerente). Selecionar a data de atendimento e o emitente: Clínica Vivaclin Saúde, Dra. Danielle (externas) ou Dra. Juliana (externas). Não mistura titularidades.
- Inclui atendimentos finalizados na data selecionada, inclusive retornos, com nome, CPF, endereço completo com CEP, valor registrado da consulta e conferência. Não inclui faltas, cancelamentos ou consultas apenas agendadas. Não recalcula valores nem desconta taxas ou repasses.
- Valor de consulta externa prioriza o principal original do recebimento gerenciado e o registro fiscal vinculado; não considera taxa de cartão, acréscimo ou parcela isolada. Ausência de valor fica em branco no Excel e identificada na tela. Titularidade externa divergente ou não confirmada é excluída e contabilizada em aviso. Não confundir com registro de pagamento nem emissão automática de nota fiscal.
- Não associa CPF/endereço por nome isolado; casos sem vínculo, CPF inválido, endereço incompleto e valor não registrado são sinalizados para conferência. Zero registrado em consulta da clínica é identificado como sem cobrança.
- Exportação em Excel com CPF/CEP como texto, valores em formato numérico e segunda aba de conferência; impressão/salvar PDF em A4 paisagem. Nenhum envio externo automático.
- API GET de leitura com autenticação e perfil financeiro; resposta privada sem cache. Consulta os dados estruturados, identificação do paciente e os registros financeiros existentes. Nenhuma gravação do relatório, alteração de esquema, migração, redefinição de dados ou publicação em produção.
- 32 testes direcionados aprovados, incluindo acesso da API, banco SQLite sintético sem alterações, separação por emitente, homônimos, valores, Excel e regressões. Build Next.js 16.5.1 (Webpack), TypeScript e 38/38 páginas estáticas aprovados; build hermético com fonte Geist local para validação. BUILD_ID: Ak45bCRTP_YI0ZpY-cxq0.
- Homologação visual/manual e conferência de casos reais continuam pendentes. Testar os três emitentes, data da consulta, cadastro completo e impressão/PDF antes da publicação.
