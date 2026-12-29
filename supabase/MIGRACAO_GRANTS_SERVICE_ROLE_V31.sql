begin;

-- Correção para projetos, branches e resets do Supabase criados com
-- privilégios seguros por padrão. O navegador nunca recebe service_role.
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
