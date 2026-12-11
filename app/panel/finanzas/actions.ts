"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { exigirFinanzas } from "@/lib/finanzas/acceso";
import { gastoSchema, type GastoInput } from "@/lib/validation/gasto";
import type { ResultadoAccion } from "@/lib/guards";
import { sumarDias } from "@/lib/finanzas/periodos";

function rev() {
  revalidatePath("/panel/finanzas", "layout");
}
const msg = (e: { message: string } | null, d: string) => e?.message?.trim() || d;

/** Editar o anular: quien lo cargó o un dueño (la RLS lo exige igual). */
async function puedeTocar(id: string, userId: string, dueno: boolean): Promise<boolean> {
  if (dueno) return true;
  const supabase = await createClient();
  const { data } = await supabase.from("expenses").select("created_by").eq("id", id).maybeSingle();
  return data?.created_by === userId;
}

function fila(d: GastoInput) {
  return {
    catalog_id: d.catalogId,
    category: d.category,
    description: d.description,
    amount: d.amount,
    expense_date: d.expenseDate,
    payment_method: d.paymentMethod,
    supplier_name: d.supplierName,
    receipt_ref: d.receiptRef,
    is_recurring: d.isRecurring,
  };
}

export async function guardarGasto(id: string | null, input: GastoInput): Promise<ResultadoAccion> {
  const acceso = await exigirFinanzas();
  const parsed = gastoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const supabase = await createClient();
  if (id && !(await puedeTocar(id, acceso.userId, acceso.dueno))) {
    return { ok: false, message: "Solo puede editarlo quien lo cargó o un dueño" };
  }
  if (id) {
    const { data, error } = await supabase
      .from("expenses")
      .update({ ...fila(parsed.data), updated_by: acceso.userId })
      .eq("id", id)
      .eq("is_deleted", false)
      .select("id");
    if (error) return { ok: false, message: msg(error, "No se pudo guardar") };
    if (!data?.length) return { ok: false, message: "Solo puede editarlo quien lo cargó o un dueño" };
    rev();
    return { ok: true, message: "Gasto actualizado" };
  }
  const { error } = await supabase
    .from("expenses")
    .insert({ ...fila(parsed.data), created_by: acceso.userId, updated_by: acceso.userId });
  if (error) return { ok: false, message: msg(error, "No se pudo guardar") };
  rev();
  return { ok: true, message: "Gasto cargado" };
}

export async function anularGasto(id: string, motivo: string): Promise<ResultadoAccion> {
  const acceso = await exigirFinanzas();
  if (motivo.trim().length < 3) return { ok: false, message: "Escribí el motivo" };
  if (!(await puedeTocar(id, acceso.userId, acceso.dueno))) {
    return { ok: false, message: "Solo puede anularlo quien lo cargó o un dueño" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: acceso.userId,
      delete_reason: motivo.trim(),
      updated_by: acceso.userId,
    })
    .eq("id", id)
    .eq("is_deleted", false)
    .select("id");
  if (error) return { ok: false, message: msg(error, "No se pudo anular") };
  if (!data?.length) return { ok: false, message: "Solo puede anularlo quien lo cargó o un dueño" };
  rev();
  return { ok: true, message: "Gasto anulado (queda en el historial)" };
}

/**
 * Copia los gastos marcados como "fijos" (sueldos, alquiler…) de un mes al
 * mes siguiente, misma fecha (o último día si el mes es más corto). No
 * duplica los que ya se copiaron.
 */
export async function copiarFijos(mesOrigen: string): Promise<ResultadoAccion> {
  const acceso = await exigirFinanzas();
  if (!/^\d{4}-\d{2}$/.test(mesOrigen)) return { ok: false, message: "Mes inválido" };
  const desde = `${mesOrigen}-01`;
  const finOrigen = sumarDias(`${sumarDias(desde, 32).slice(0, 7)}-01`, -1);
  const mesDestino = sumarDias(finOrigen, 1).slice(0, 7);
  const finDestino = sumarDias(`${sumarDias(`${mesDestino}-01`, 32).slice(0, 7)}-01`, -1);

  const supabase = await createClient();
  const [{ data: fijos }, { data: yaEnDestino }] = await Promise.all([
    supabase.from("expenses").select("*").eq("is_recurring", true).eq("is_deleted", false)
      .gte("expense_date", desde).lte("expense_date", finOrigen),
    supabase.from("expenses").select("catalog_id, category, description").eq("is_deleted", false)
      .gte("expense_date", `${mesDestino}-01`).lte("expense_date", finDestino),
  ]);
  const existe = new Set((yaEnDestino ?? []).map((g) => `${g.catalog_id}|${g.category}|${g.description}`));
  const nuevos = (fijos ?? [])
    .filter((g) => !existe.has(`${g.catalog_id}|${g.category}|${g.description}`))
    .map((g) => {
      const dia = g.expense_date.slice(8, 10);
      const fecha = `${mesDestino}-${dia}` > finDestino ? finDestino : `${mesDestino}-${dia}`;
      return {
        catalog_id: g.catalog_id, category: g.category, description: g.description, amount: g.amount,
        expense_date: fecha, payment_method: g.payment_method, supplier_name: g.supplier_name,
        receipt_ref: null, is_recurring: true, created_by: acceso.userId, updated_by: acceso.userId,
      };
    });
  if (nuevos.length === 0) return { ok: true, message: "No había gastos fijos para copiar (o ya estaban copiados)" };
  const { error } = await supabase.from("expenses").insert(nuevos);
  if (error) return { ok: false, message: msg(error, "No se pudieron copiar") };
  rev();
  return { ok: true, message: `Se copiaron ${nuevos.length} gastos fijos. Revisá los importes por si cambiaron.` };
}

// ------------------------------------------------------------
// Accesos
// ------------------------------------------------------------
export async function agregarAcceso(email: string, rol: "dueno" | "invitado"): Promise<ResultadoAccion> {
  const acceso = await exigirFinanzas();
  if (!acceso.dueno) return { ok: false, message: "Solo un dueño puede dar acceso" };
  if (rol === "dueno" && !acceso.superadmin) return { ok: false, message: "Solo el administrador general designa dueños" };
  const supabase = await createClient();
  const { data: perfil } = await supabase
    .from("profiles")
    .select("id, is_active")
    .ilike("email", email.trim())
    .maybeSingle();
  if (!perfil) return { ok: false, message: "No hay un usuario con ese email. Primero tiene que existir como usuario del panel." };
  if (!perfil.is_active) return { ok: false, message: "Ese usuario está desactivado" };
  const { error } = await supabase
    .from("finance_access")
    .insert({ user_id: perfil.id, role: rol, created_by: acceso.userId });
  if (error) {
    return { ok: false, message: /duplicate|unique/i.test(error.message) ? "Esa persona ya tiene acceso" : error.message };
  }
  rev();
  return { ok: true, message: rol === "dueno" ? "Dueño designado" : "Acceso otorgado" };
}

export async function quitarAcceso(userId: string): Promise<ResultadoAccion> {
  const acceso = await exigirFinanzas();
  if (!acceso.dueno) return { ok: false, message: "Solo un dueño puede quitar accesos" };
  if (userId === acceso.userId) return { ok: false, message: "No podés quitarte el acceso a vos mismo" };
  const supabase = await createClient();
  const { data: actual } = await supabase.from("finance_access").select("role").eq("user_id", userId).maybeSingle();
  if (actual?.role === "dueno" && !acceso.superadmin) {
    return { ok: false, message: "A un dueño solo lo puede quitar el administrador general" };
  }
  const { data, error } = await supabase.from("finance_access").delete().eq("user_id", userId).select("user_id");
  if (error) return { ok: false, message: error.message };
  if (!data?.length) return { ok: false, message: "No se pudo quitar (un dueño solo lo designa o quita el administrador general)" };
  rev();
  return { ok: true, message: "Acceso quitado" };
}
