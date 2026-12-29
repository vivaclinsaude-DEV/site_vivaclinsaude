begin;

alter table public.auth_users drop constraint if exists auth_users_role_check;
alter table public.auth_users add constraint auth_users_role_check
  check (role in ('Master', 'Administrador', 'Gerente', 'Usuário', 'Profissional', 'Marketing'));

commit;
