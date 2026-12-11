import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { exigirFinanzas } from "@/lib/finanzas/acceso";
import { AccesosManager, type AccesoFila } from "@/components/finanzas/AccesosManager";

export const metadata = { title: "Accesos a estadísticas" };

export default async function AccesosPage() {
  const acceso = await exigirFinanzas();
  if (!acceso.dueno) notFound();
  const supabase = await createClient();
  const { data: filas } = await supabase.from("finance_access").select("user_id, role").order("role");
  const ids = (filas ?? []).map((f) => f.user_id);
  const { data: perfiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };
  const perfil = new Map((perfiles ?? []).map((p) => [p.id, p]));
  const accesos: AccesoFila[] = (filas ?? []).map((f) => ({
    userId: f.user_id,
    nombre: perfil.get(f.user_id)?.full_name || perfil.get(f.user_id)?.email || "Usuario",
    email: perfil.get(f.user_id)?.email ?? null,
    rol: f.role as "dueno" | "invitado",
    esYo: f.user_id === acceso.userId,
  }));
  return <AccesosManager accesos={accesos} superadmin={acceso.superadmin} />;
}
