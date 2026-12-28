# VivaClin Saúde · revisão 168 + MOD-001 + MOD-002 + MOD-003 + MOD-004 + MOD-005 + MOD-006 + MOD-007 + MOD-008 + MOD-009 + MOD-010 + MOD-011 + MOD-012 + MOD-013 + MOD-014 + MOD-015 + MOD-016 + MOD-017 + MOD-018 + MOD-019 + MOD-020

A base Next.js corresponde ao commit 343115554cd60987c8bd8a927e724ce5934ad66b do repositório vivaclinsaude-DEV/site_vivaclinsaude. A origem do conteúdo institucional corresponde à revisão 168, commit 02ecd4d39675f0d7b89f5012d4855522d3aa9c84. Os originais foram preservados no GitHub e no projeto de origem. Os ZIPs originais ficaram separados.

## Alterações

- A rota inicial carrega a revisão institucional 168. Os arquivos institucionais ficam em public e as páginas Next.js preexistentes continuam nos seus endereços. O sitemap inclui ambos os conjuntos. Os endereços canônicos usam o domínio institucional.
- MOD-001 aplica os três blocos sob a figura de Como chegar, na página própria e na página inicial.
- MOD-002 aplica o retrato oficial de Bruna Medeiros ao perfil, à galeria, à equipe e à seção de Estética. A página Laser Day leva à ficha do aparelho na Política de Privacidade.
- MOD-003 centraliza o título da Política de Privacidade e amplia o texto introdutório justificado.
- MOD-004 atualiza os cartões das médicas com a formação, a pós-graduação, a indicação NÃO ESPECIALISTA e a imagem da área de atuação. A mesma indicação aparece nas legendas da abertura.
- MOD-005 apresenta a pós-graduação no perfil da Dra. Juliana e explica as áreas de atendimento nos perfis das duas médicas.
- MOD-006 coloca a pós-graduação da Dra. Juliana no primeiro parágrafo e destaca em negrito como são as consultas nas áreas de atuação de cada médica.
- MOD-007 substitui exclusivamente os cinco textos de áreas de atendimento na seção Sobre a profissional dos perfis da Dra. Juliana e da Dra. Danielle. Mantém as qualificações, a indicação NÃO ESPECIALISTA e os nomes das áreas em negrito. A geração das páginas estáticas foi concluída e a comparação com MOD-006 confirmou que apenas os dois perfis, o gerador e este registro foram modificados. Não foi executado novo build Next.js nesta revisão exclusivamente textual.
- MOD-008 adiciona ao cartão do tour o vídeo da clínica, com reprodução na página.
- MOD-009 padroniza os cartões de Nossa Equipe com imagem e link para a área de atuação de cada profissional.
- MOD-010 corrige o título e a entrada no índice de Equipamento de Depilação a Laser! na Política de Privacidade.
- MOD-011 alinha os blocos de área de atuação na base dos cartões de Nossa Equipe.
- MOD-012 renomeia os itens do submenu Clínica para Fotos e Reel_tour_vivaclin e direciona cada um ao conteúdo correspondente.
- MOD-013 adiciona ao menu Nossa Equipe um submenu com os cinco perfis e preserva o acesso à página da equipe.
- MOD-014 destaca a formação das médicas, padroniza os retratos principais e ajusta o título do equipamento na Política de Privacidade.
- MOD-015 organiza o cabeçalho e os submenus em ordem alfabética e separa as páginas Fotos da clínica e Reel_tour_vivaclin. O vídeo inicia no mudo quando o navegador permite reprodução automática.
- MOD-016 coloca Nossa Equipe antes de Laser Day e restaura a sequência do menu principal conforme a referência.
- MOD-017 coloca as médicas primeiro no submenu Nossa Equipe e adiciona miniaturas, ampliação, contagem, legendas e navegação por teclado e deslize à galeria.
- MOD-018 faz Clínica abrir Reel e Fotos juntos, preserva as duas páginas individuais e apresenta a troca de fotos em pilha com prévia nas laterais.
- MOD-019 informa no formulário de Contato, na página inicial e na Política de Privacidade que a cópia das conversas no WhatsApp da recepção é apagada após 90 dias do último contato, observada a exceção já descrita.
- MOD-020 corrige o build do commit 5f9a6ef. As páginas React preexistentes ficam no grupo app/(institucional). O layout raiz duplicado é removido para preservar o documento próprio de /backup e /backup/privacidade. As URLs públicas e o aviso de 90 dias são preservados.
- As páginas estáticas incorporadas não incluem tags de publicidade. As páginas legadas em React mantêm a configuração preexistente. Antes de publicar, compare essa configuração com a Política de Privacidade.
- A hospedagem de homologação recebe cabeçalho X-Robots-Tag com noindex. A configuração de indexação da Vercel em produção continua ativa.

## Executar e homologar

Use Node.js 20.9 ou superior. Na raiz extraída, execute:

```sh
npm ci
npm run build
npm run start -- --port 4184
```

Abra http://localhost:4184/ e teste o menu, Como chegar, Nossa Equipe, o perfil de Bruna, Laser Day e Política de Privacidade. Confira também os links antigos, o Portal do Paciente, os destinos dos mapas e o formulário sem enviar dados reais. Para editar o conteúdo estático, altere institutional/site-template.html ou os dados em institutional e rode `python3 institutional/build-pages.py` antes do build. Os estilos estáticos ficam em public/styles.css.

## Publicar e reverter

Depois da aprovação, compare o HEAD da branch de produção no GitHub com o commit-base indicado acima. Incorpore apenas as diferenças revisadas deste pacote ao checkout do mesmo repositório. Preserve a pasta .git, os arquivos de ambiente e as configurações da Vercel e do Supabase. Valide o deploy de homologação antes de autorizar commit, push e publicação. Registre o deployment de produção atualmente ativo para poder restaurá-lo pela Vercel. Se a regressão estiver no código, reverta o commit da consolidação no GitHub, sem reescrever o histórico.

Para corrigir o checkout já sobre o commit 5f9a6ef, aplique o patch MOD-020 na raiz do repositório com git apply --check e, em seguida, git apply. Antes de enviar o commit corretivo, execute npm run build. Para os arquivos removidos, use o patch com a opção --reverse caso precise voltar ao estado anterior do checkout. Para reverter produção, restaure a implantação anteriormente ativa na Vercel.
