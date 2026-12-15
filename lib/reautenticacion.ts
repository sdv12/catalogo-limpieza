import "server-only";
import { createClient as crearClienteSupabase } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEMO_LOCAL } from "@/lib/demo/activo";

/**
 * Acciones sensibles (dar de baja un producto): quien entró con email y
 * contraseña la tiene que volver a escribir; quien entró con Google no tiene
 * contraseña y queda exceptuado. La base (trigger) exige la confirmación, así
 * que no se puede saltear llamando a la API directo.
 */
export type AccionSensible = "baja_producto";

/** true si la sesión actual se abrió con Google (OAuth). */
export async function sesionConGoogle(): Promise<boolean> {
  if (DEMO_LOCAL) return true; // el demo no tiene contraseñas
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const amr = (data?.claims?.amr ?? []) as { method?: string }[];
  return Array.isArray(amr) && amr.some((m) => m?.method === "oauth");
}

/**
 * Verifica la contraseña del usuario actual contra Supabase Auth y deja una
 * confirmación de un solo uso (2 min) para la acción. La sesión de prueba se
 * cierra enseguida y no toca la sesión del navegador.
 */
export async function confirmarConContrasena(accion: AccionSensible, contrasena: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !contrasena) return false;

  const prueba = crearClienteSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await prueba.auth.signInWithPassword({ email: user.email, password: contrasena });
  if (error || data.user?.id !== user.id) return false;
  await prueba.auth.signOut({ scope: "local" }).catch(() => {});

  const { error: e2 } = await createAdminClient()
    .from("confirmaciones_sensibles")
    .insert({ user_id: user.id, accion });
  return !e2;
}
