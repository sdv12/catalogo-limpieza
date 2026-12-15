-- ============================================================
-- Dar de baja un producto exige confirmar la contraseña
-- Quien entró con email y contraseña la tiene que volver a escribir; quien
-- entró con Google (sesión OAuth) no tiene contraseña y queda exceptuado.
-- El panel verifica la contraseña contra Supabase Auth y deja una
-- confirmación de un solo uso válida 2 minutos; este trigger la consume.
-- Así no se puede saltear llamando a la API directamente.
-- ============================================================

create table if not exists public.confirmaciones_sensibles (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  accion     text not null check (accion in ('baja_producto')),
  expira     timestamptz not null default now() + interval '2 minutes',
  created_at timestamptz not null default now()
);
create index if not exists confirmaciones_sensibles_user_idx on public.confirmaciones_sensibles (user_id, accion, expira);
alter table public.confirmaciones_sensibles enable row level security;
-- sin políticas: solo el servidor (service_role) escribe, solo el trigger lee
revoke all on public.confirmaciones_sensibles from anon, authenticated;

comment on table public.confirmaciones_sensibles is
  'Confirmaciones de contraseña de un solo uso (2 min) para acciones sensibles. Las crea el servidor tras verificar la contraseña.';

create or replace function public.sesion_con_google()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'amr', '[]'::jsonb) @> '[{"method": "oauth"}]'::jsonb;
$$;

create or replace function public.exigir_confirmacion_baja_producto()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  if auth.uid() is null or not (new.is_deleted and not old.is_deleted) then
    return new;
  end if;
  if public.sesion_con_google() then
    return new;
  end if;

  select c.id into v_id
    from public.confirmaciones_sensibles c
   where c.user_id = auth.uid() and c.accion = 'baja_producto' and c.expira > now()
   order by c.expira
   limit 1
   for update skip locked;
  if v_id is null then
    raise exception 'Para dar de baja un producto confirmá tu contraseña'
      using errcode = '42501';
  end if;
  delete from public.confirmaciones_sensibles
   where id = v_id or expira < now() - interval '1 day';
  return new;
end;
$$;

drop trigger if exists trg_exigir_confirmacion_baja on public.products;
create trigger trg_exigir_confirmacion_baja
  before update of is_deleted on public.products
  for each row execute function public.exigir_confirmacion_baja_producto();
