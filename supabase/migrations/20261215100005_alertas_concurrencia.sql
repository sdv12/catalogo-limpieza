-- ============================================================
-- Alertas de lentitud: antiinundación firme con pedidos simultáneos
-- Prueba de resistencia: 150 avisos distintos de una misma persona a la
-- vez registraban 60 (tope 30). Se serializan por persona con un candado
-- de transacción (no frena a las demás personas).
-- ============================================================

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

  -- Una persona a la vez: sin esto, muchos avisos simultáneos pasaban todos
  -- el control de antiinundación antes de que se guardara el primero.
  perform pg_advisory_xact_lock(hashtext('alerta_lenta:' || v_uid::text));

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
