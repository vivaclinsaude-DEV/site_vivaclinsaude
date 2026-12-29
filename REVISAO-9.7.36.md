# Vivaclin — revisão 9.7.36 (29/12/2026)

Base cumulativa: 9.7.35, preservando o relatório diário de notas fiscais e as revisões anteriores.

## Alteração
- Aplicação administrativa: verificação automática da revisão do banco a cada 15 segundos enquanto a tela está visível, com leitura integral quando há mudança ou, mesmo sem mudança do carimbo, a cada 120 segundos. Assim, marcações, cadastros, agenda, dados clínicos e demais dados da tela principal são atualizados sem F5.
- Atualização ao voltar à aba/aplicativo, ao recuperar conexão, ao puxar para baixo no início da tela e pelo botão Atualizar no cabeçalho. Após gravação da tela principal, tenta buscar os dados confirmados. Não remonta a tela nem reinicia o formulário; mantém filtros e navegação. Se houver alterações locais ainda não confirmadas, aguarda sua resolução; atualização manual exige confirmação antes de descartar alterações locais pendentes.
- Portal do paciente autenticado: consulta de atualização a cada 30 segundos no painel de consultas, ao retornar à tela ou com o gesto de atualização. Não interfere no cadastro, login, fluxo de marcação ou gravação de contato.
- Consulta leve por carimbo de revisão, sem cache de navegador, autenticada e sem gravação automática de números de pacientes. O servidor mantém as autorizações e as regras de negócio existentes. Consultas de exportação/relatórios e painéis com consultas próprias mantêm seus fluxos específicos.
- Respostas de leitura iniciadas antes de uma gravação local são descartadas; autosave não reaplica listas de consultas, cadastros ou regras de preço já gravadas por ações próprias. Gravação genérica com revisão desatualizada é recusada com aviso; operações específicas mantêm suas verificações próprias.
- Sem migrações, alterações de esquema, redefinições ou alteração da configuração do banco. Não houve acesso nem publicação no ambiente produtivo.

## Validação
- 40 testes direcionados aprovados (incluindo API, marcação, cadastro, preservação de estado, convênios/preços, portal e relatório de notas fiscais).
- Simulação com dois dispositivos, revisão leve, atualização de paciente e de consulta, proteção da gravação, ausência de gravações nas consultas de sincronização, gatilhos de foco e visibilidade, verificação Supabase.
- TypeScript e build Next.js 16.5.1 (Webpack, fonte Geist local no ambiente de teste), 38/38 páginas estáticas aprovadas. BUILD_ID: hB0C-gherNlpFaJo1rrPZ.
- Homologação manual ainda pendente: abrir a agenda em dois dispositivos com a mesma base de teste; marcar e editar uma consulta em um, conferir no outro sem F5; editar um cadastro; testar a retomada da tela, gesto móvel e botão Atualizar; conferir que um formulário em edição não seja apagado.
