import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { obtenerPerfil } from "@/lib/dal";
import type { DatosFinanzas } from "@/lib/finanzas/estadisticas";
import type { ResumenFinanzas } from "@/lib/finanzas/resumen";

export type AccesoFinanzas = { tiene: boolean; dueno: boolean; superadmin: boolean; userId: string };

/** Quién puede ver Estadísticas y gastos: superadmin, dueños e invitados de un dueño. */
export const accesoFinanzas = cache(async (): Promise<AccesoFinanzas> => {
  const perfil = await obtenerPerfil();
  if (perfil.is_superadmin) return { tiene: true, dueno: true, superadmin: true, userId: perfil.id };
  const supabase = await createClient();
  const { data } = await supabase.from("finance_access").select("role").eq("user_id", perfil.id).maybeSingle();
  return { tiene: !!data, dueno: data?.role === "dueno", superadmin: false, userId: perfil.id };
});

/** 404 si no tiene acceso (no revela que la sección existe). */
export async function exigirFinanzas(): Promise<AccesoFinanzas> {
  const a = await accesoFinanzas();
  if (!a.tiene) notFound();
  return a;
}

export async function cargarDatosFinanzas(desde: string, hasta: string): Promise<DatosFinanzas> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finanzas_datos", { p_desde: desde, p_hasta: hasta });
  if (error || !data) throw new Error(error?.message ?? "No se pudieron cargar las estadísticas");
  return data as unknown as DatosFinanzas;
}

/**
 * Resumen ya sumado en la base (rápido aunque haya muchas sucursales).
 * lugar: null = toda la empresa, "general" = solo gastos generales, o el id.
 */
export async function cargarResumenFinanzas(desde: string, hasta: string, lugar: string | null): Promise<ResumenFinanzas> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finanzas_resumen", { p_desde: desde, p_hasta: hasta, p_lugar: lugar ?? undefined });
  if (error || !data) throw new Error(error?.message ?? "No se pudieron cargar las estadísticas");
  return data as unknown as ResumenFinanzas;
}
