begin;

create table if not exists public.first_access_codes (
  id text primary key,
  user_id bigint not null references public.auth_users(id) on delete cascade,
  code_hash text not null,
  expires_at bigint not null,
  attempts integer not null default 0,
  used_at bigint,
  created_at bigint not null
);

create index if not exists first_access_codes_user_id_idx
  on public.first_access_codes(user_id);
create index if not exists first_access_codes_expires_at_idx
  on public.first_access_codes(expires_at);

alter table public.first_access_codes enable row level security;
revoke all on table public.first_access_codes from anon, authenticated;

commit;
