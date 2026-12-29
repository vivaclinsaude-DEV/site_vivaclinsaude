-- Homologação primeiro. Não altera tabelas, registros, RLS ou permissões existentes.
-- Compatível com payload TEXT contendo JSON válido e com JSONB.
begin;
create or replace function public.vivaclin_portal_return_projection()
returns table(pending jsonb)
language sql stable security invoker set search_path = ''
as $$
  select coalesce((select case when jsonb_typeof(payload::jsonb -> 'portalReturnRequests') = 'object'
    then payload::jsonb -> 'portalReturnRequests' else '{}'::jsonb end
    from public.clinic_state where state_key = 'main'), '{}'::jsonb);
$$;
revoke all on function public.vivaclin_portal_return_projection() from public, anon, authenticated;
grant execute on function public.vivaclin_portal_return_projection() to service_role;
notify pgrst, 'reload schema';
commit;
-- Após testar no SQL Editor e no ambiente homologado, configurar VIVACLIN_PORTAL_RETURN_PROJECTION=1.
-- Rollback: primeiro remover a variável de ambiente e republicar; depois executar:
-- DROP FUNCTION IF EXISTS public.vivaclin_portal_return_projection();
