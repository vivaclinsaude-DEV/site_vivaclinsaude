# Acesso e senha provisória

## Banco Supabase

Execute `schema.sql` no SQL Editor. A estrutura mantém tabelas auxiliares de
versões anteriores para compatibilidade, sem utilizá-las no fluxo atual.

Em projetos, branches ou resets que retornem `permission denied`/`42501`, execute
também `MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql`. A migração concede acesso somente
ao servidor `service_role` e mantém `anon` e `authenticated` sem acesso às
tabelas internas de autenticação. Ela verifica a existência de cada tabela e
também funciona em bancos antigos ou parciais.

## Variáveis protegidas

Cadastre na Vercel e no ambiente hospedado:

- `SUPABASE_URL`: endereço do projeto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: chave protegida `service_role`.
- `RESEND_API_KEY`: chave privada da API Resend, usada apenas nas confirmações de agendamento dos pacientes.
- `EMAIL_FROM`: remetente verificado para as confirmações de agendamento, por exemplo `Vivaclin Saúde <noreply@acesso.vivaclinsaude.com.br>`.
- `APP_URL`: endereço externo completo do sistema.

As variáveis devem valer para `Production` e `Preview`. Nunca coloque a chave
Resend em arquivos enviados ao GitHub.

## Fluxo implementado

1. O administrador cadastra nome, e-mail válido e perfil.
2. O sistema mostra ao Administrador o login e uma senha provisória exclusiva, em exibição única.
3. O Administrador copia e entrega a senha por meio seguro; o acesso do funcionário não é enviado por e-mail.
4. No primeiro login, a senha provisória abre diretamente a criação da nova senha.
5. Nenhum código ou confirmação por e-mail é exigido para essa troca.
6. Se o usuário esquecer a senha, somente o perfil Administrador pode redefini-la.
7. A redefinição encerra as sessões antigas e mostra uma nova senha provisória ao Administrador.
