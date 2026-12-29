-- Vivaclin Saúde 3.1: permite o perfil Marketing na autenticação interna.
-- Execute no SQL Editor do Supabase antes de cadastrar o primeiro usuário de Marketing.

begin;

alter table public.auth_users
  drop constraint if exists auth_users_role_check;

alter table public.auth_users
  add constraint auth_users_role_check
  check (role in ('Administrador', 'Gerente', 'Usuário', 'Profissional', 'Marketing'));

commit;
