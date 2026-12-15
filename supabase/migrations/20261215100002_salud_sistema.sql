-- ============================================================
-- Salud del sistema
-- 1. Alertas de lentitud: el panel avisa cuando algo tarda más de 5 s
--    y lo registra acá para los administradores generales.
-- 2. estado_sistema(): tamaño de la base y de los archivos, conexiones y
--    alertas recientes, para advertir antes de llegar a los límites.
-- Todo es liviano: lecturas de catálogo de Postgres y un índice por fecha.
-- ============================================================

create table if not exists public.system_alerts (
  id          bigint generated always as identity primary key,
  kind        text not null default 'lentitud' check (kind in ('lentitud')),
  path        text not null check (length(path) <= 200),
  duration_ms integer not null check (duration_ms between 0 and 600000),
  user_id     uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table public.system_alerts is
  'Pantallas o acciones del panel que tardaron más de 5 s. Se borran solas a los 90 días.';

create index if not exists system_alerts_created_idx on public.system_alerts (created_at desc);
create index if not exists system_alerts_user_idx on public.system_alerts (user_id, created_at desc);

alter table public.system_alerts enable row level security;

drop policy if exists "alertas: superadmin lee" on public.system_alerts;
create policy "alertas: superadmin lee" on public.system_alerts
  for select to authenticated using ((select public.is_superadmin()));

revoke insert, update, delete, truncate on public.system_alerts from anon, authenticated;

-- ------------------------------------------------------------
-- Registrar una alerta (la llama /api/alertas con la sesión del usuario)
-- Antiinundación: una por persona y pantalla por minuto, 30 por hora.
-- ------------------------------------------------------------
create or replace function public.registrar_alerta_lenta(p_path text, p_ms integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_ms is null or p_ms < 5000 or p_ms > 600000 then
    return;
  end if;
  p_path := left(coalesce(nullif(btrim(p_path), ''), '?'), 200);

  if exists (
    select 1 from public.system_alerts
    where user_id = v_uid and path = p_path and created_at > now() - interval '1 minute'
  ) then
    return;
  end if;
  if (select count(*) from public.system_alerts
      where user_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
    return;
  end if;

  insert into public.system_alerts (path, duration_ms, user_id) values (p_path, p_ms, v_uid);

  -- Limpieza: usa el índice por fecha, casi siempre no borra nada.
  delete from public.system_alerts where created_at < now() - interval '90 days';
end;
$$;

revoke execute on function public.registrar_alerta_lenta(text, integer) from public, anon;
grant execute on function public.registrar_alerta_lenta(text, integer) to authenticated;

-- ------------------------------------------------------------
-- Estado del sistema (solo administradores generales)
-- ------------------------------------------------------------
create or replace function public.estado_sistema()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v jsonb;
begin
  if not public.is_superadmin() then
    raise exception 'Solo los administradores generales ven el estado del sistema'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage_bytes', (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o),
    'conexiones', (select count(*) from pg_stat_activity where backend_type = 'client backend'),
    'conexiones_max', current_setting('max_connections')::int,
    'consulta_mas_larga_s', (
      select coalesce(round(max(extract(epoch from now() - a.query_start)))::int, 0)
      from pg_stat_activity a
      where a.state = 'active' and a.backend_type = 'client backend' and a.pid <> pg_backend_pid()
    ),
    'tablas', (
      select coalesce(jsonb_agg(t order by t.bytes desc), '[]'::jsonb)
      from (
        select c.relname as nombre, pg_total_relation_size(c.oid) as bytes, c.reltuples::bigint as filas
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by pg_total_relation_size(c.oid) desc
        limit 8
      ) t
    ),
    'alertas_24h', (select count(*) from public.system_alerts where created_at > now() - interval '24 hours'),
    'alertas_7d', (select count(*) from public.system_alerts where created_at > now() - interval '7 days'),
    'ultimas_alertas', (
      select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
      from (
        select a.path, a.duration_ms, a.created_at, p.email
        from public.system_alerts a left join public.profiles p on p.id = a.user_id
        order by a.created_at desc
        limit 30
      ) x
    )
  ) into v;
  return v;
end;
$$;

revoke execute on function public.estado_sistema() from public, anon;
grant execute on function public.estado_sistema() to authenticated;
