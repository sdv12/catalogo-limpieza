import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EstadoSistema } from "@/lib/sistema";

/** Estado del sistema (solo administradores generales). null si falla. */
export async function cargarEstadoSistema(): Promise<EstadoSistema | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("estado_sistema");
  if (error || !data) return null;
  return data as unknown as EstadoSistema;
}
