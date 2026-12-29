# Vivaclin — revisão 9.7.33 (28/12/2026)

Base: revisão 9.7.32. Escopo restrito à classificação Clínica/Externa para a Dra. Danielle e a Dra. Juliana.

- O campo Classificação da consulta fica visível para as duas médicas cadastradas, respeitando perfil autorizado e a seleção do profissional. Não é ocultado quando uma pendência cadastral impede a autorização fiscal.
- A verificação do CRM aceita as representações usuais do mesmo número, inclusive pontos, UF antes/depois, indicação de número e CRM completo no campo de conselho. Reconhece os nomes cadastrados da Danielle e as variantes já utilizadas no portal. A apresentação por nome não concede autorização fiscal.
- Preservada a exigência de CRM válido vinculado à profissional ativa e identificada, com bloqueio de CRM ausente/incompatível, conselho divergente, contas não autorizadas e titularidade equivocada. Se o registro estiver irregular, a opção Externa permanece bloqueada e é exibida orientação de cadastro.
- Nenhum lançamento, agendamento, regra de preço, imposto ou banco de dados acessado ou alterado; sem migrações nem publicação.
- 31 testes direcionados aprovados, inclusive ambas as médicas, variantes de CRM, registro de consulta externa, recebimento individual e separação do financeiro da clínica. Um teste adicional de consolidado que usa cadastro sem identificador também falhava na base 9.7.32; não foi alterado.
- Build Next.js 16.5.1 (Webpack), TypeScript e 37/37 páginas estáticas aprovados. BUILD_ID: Kqym7tvfTHJHMDyceFt2F. Homologação manual em navegador e conferência do cadastro real ainda pendentes.
- Para homologar: selecionar Fácil Consulta e alternar entre Danielle e Juliana. Conferir as opções Clínica e Externa e, com CRM válido, agendar cada classificação com dados fictícios. Caso seja exibida a orientação de CRM, conferir Conselho profissional CRM/MG e Número do CRM 97775 (Danielle) ou 100919 (Juliana) no cadastro, sem alteração automática.
