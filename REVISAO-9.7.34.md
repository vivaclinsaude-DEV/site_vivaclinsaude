# Vivaclin — revisão 9.7.34 (28/12/2026)

Base: revisão 9.7.33. Escopo: disponibilizar Tríade Calistenia no agendamento do Portal do Paciente.

- Reconhece o cadastro legado "Tríade" (existente na configuração e na regra de desconto padrão do sistema), o nome completo "Tríade Calistenia" e a variante com hífen ou travessão.
- A opção apresenta "Tríade Calistenia" na seleção, confirmação do agendamento e e-mail. O valor enviado à API continua sendo o nome exato do convênio ativo cadastrado, preservando o vínculo de preços e faturamento, sem renomear o cadastro.
- Somente Du Benefícios e Tríade Calistenia ativos são publicados. Particular permanece como tipo de atendimento separado; projetos e outros convênios continuam privados. Quando coexistirem os dois nomes ativos para Tríade, prefere o nome completo, sem revelar opções duplicadas. Não cria ou reativa convênios.
- 46 testes direcionados aprovados, incluindo API, gravação do agendamento em banco de teste SQLite com chave Tríade, preço do convênio, rejeição a convênios não autorizados e preservação das configurações.
- Build Next.js 16.5.1 (Webpack), TypeScript e 37/37 páginas estáticas aprovados. BUILD_ID: 2Paybqz45lVTeVJwzBm5_.
- Sem alteração de esquema, credenciais, dados, regras de preço, migrações ou publicação em produção. Aceite visual/manual pendente. Para homologar, selecionar atendimento Convênio no portal e escolher Tríade Calistenia; conferir valor conforme data, profissional e regras do cadastro ativo.
