-- Executar no SQL Editor em cada projeto, separadamente. Não exibe payloads, CPF ou prontuários.
select column_name, data_type from information_schema.columns where table_schema='public' and table_name='clinic_state';
select state_key, count(*) as registros, round(avg(octet_length(payload::text))) as bytes_medios,
 max(octet_length(payload::text)) as bytes_maximos, sum(octet_length(payload::text)) as bytes_totais
from public.clinic_state group by state_key order by bytes_totais desc;
-- Identificar o início das estatísticas (se disponível/permissão concedida).
select stats_reset from pg_stat_statements_info;
-- RLS ativo e força de RLS, sem dados pessoais.
select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by c.relname;
select schemaname, tablename, policyname, roles, cmd from pg_policies where schemaname='public' order by tablename, policyname;
select grantee, table_name, privilege_type from information_schema.role_table_grants where table_schema='public'
and grantee in ('anon','authenticated','service_role') order by table_name,grantee,privilege_type;
-- Conferir tamanho do JSON por chave de topo, sem valores. Executar apenas se JSON válido.
select k.key, octet_length(k.value::text) as bytes from public.clinic_state c
cross join lateral jsonb_each(c.payload::jsonb) k where c.state_key='main' order by bytes desc;
