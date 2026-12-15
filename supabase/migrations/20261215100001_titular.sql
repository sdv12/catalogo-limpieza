-- ============================================================
-- Titular del sistema
-- Todos los administradores generales (is_superadmin) tienen el mismo
-- control, salvo que el TITULAR no puede ser quitado por nadie desde el
-- panel: ni bajarle el nivel, ni desactivarlo, ni borrar su perfil.
-- La marca de titular solo se cambia por SQL / service_role
-- (auth.uid() null), nunca desde la app.
-- ============================================================

alter table public.profiles
  add column if not exists is_titular boolean not null default false;

comment on column public.profiles.is_titular is
  'Titular del sistema (dueño). Ningún usuario del panel puede quitarle el nivel, desactivarlo ni borrarlo.';

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Operaciones de backend (service_role / SQL): permitidas.
  if auth.uid() is null then
    return new;
  end if;

  if new.is_titular is distinct from old.is_titular then
    raise exception 'La marca de titular no se puede cambiar desde el panel'
      using errcode = '42501';
  end if;

  if (new.is_superadmin is distinct from old.is_superadmin
      or new.is_active is distinct from old.is_active) then
    if not public.is_superadmin() then
      raise exception 'Solo un superadmin puede cambiar privilegios o el estado de una cuenta'
        using errcode = '42501';
    end if;
    if old.is_titular then
      raise exception 'El titular del sistema no puede ser dado de baja ni perder su nivel'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.protect_profile_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and old.is_titular then
    raise exception 'El titular del sistema no se puede eliminar'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_profile_delete on public.profiles;
create trigger trg_protect_profile_delete
  before delete on public.profiles
  for each row execute function public.protect_profile_delete();

revoke execute on function public.protect_profile_delete() from public, anon, authenticated;
