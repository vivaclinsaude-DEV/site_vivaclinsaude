begin;

-- Vivaclin Saúde 3.2: correção para projetos, branches e resets do Supabase
-- criados com privilégios seguros por padrão. O navegador nunca recebe service_role.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all routines in schema public to service_role;

-- Garante que as próximas tabelas, sequências e rotinas criadas pelas
-- migrações executadas como postgres continuem acessíveis ao servidor.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
alter default privileges for role postgres in schema public
  grant execute on routines to service_role;

-- Bancos criados antes do perfil Marketing ainda podem possuir a restrição
-- antiga de perfis. A versão 3.2 atualiza essa regra no mesmo script usado
-- para reparar as permissões, evitando o erro 23514 no cadastro do usuário.
do $$
begin
  if to_regclass('public.auth_users') is not null then
    alter table public.auth_users
      drop constraint if exists auth_users_role_check;
    alter table public.auth_users
      add constraint auth_users_role_check
      check (role in ('Administrador', 'Gerente', 'Usuário', 'Profissional', 'Marketing'));
  end if;
end
$$;

-- Os dados internos de autenticação continuam indisponíveis para clientes.
-- A verificação individual mantém a migração compatível com bancos antigos
-- ou parciais nos quais alguma tabela opcional ainda não tenha sido criada.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'auth_users',
    'auth_sessions',
    'password_recovery_codes',
    'first_access_codes',
    'clinic_state',
    'privacy_requests',
    'patient_portal_accounts',
    'patient_portal_sessions'
  ]
  loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format(
        'revoke all on table public.%I from anon, authenticated',
        table_name
      );
    end if;
  end loop;
end
$$;

notify pgrst, 'reload schema';

commit;
