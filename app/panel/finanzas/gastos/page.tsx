import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { exigirFinanzas } from "@/lib/finanzas/acceso";
import { hoyArgentina, resolverPeriodo, sumarDias } from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL, type CategoriaGasto, type MedioPagoGasto } from "@/lib/finanzas/constantes";
import { FiltrosFinanzas } from "@/components/finanzas/FiltrosFinanzas";
import { GastosManager, type GastoFila } from "@/components/finanzas/GastosManager";
import { pesos } from "@/components/finanzas/formato";
import { formatearFechaHora } from "@/lib/format";

export const metadata = { title: "Gastos" };

const MES = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" });
const nombreMes = (iso: string) => MES.format(new Date(`${iso}T12:00:00Z`));

const ACCION: Record<string, string> = { create: "cargó", update: "modificó", delete: "anuló", restore: "restauró" };

export default async function GastosPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; desde?: string; hasta?: string; lugar?: string }>;
}) {
  const sp = await searchParams;
  const acceso = await exigirFinanzas();
  const periodo = resolverPeriodo(sp);
  const supabase = await createClient();

  const [{ data: lugaresRaw }, { data: filas }, { data: log }] = await Promise.all([
    supabase.rpc("finanzas_lugares"),
    supabase
      .from("expenses")
      .select("*")
      .gte("expense_date", periodo.desde)
      .lte("expense_date", periodo.hasta)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("finance_log")
      .select("id, entity_type, entity_id, action, reason, actor_email, created_at, changes")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);
  const lugares = lugaresRaw ?? [];

  const lugar = sp.lugar && (sp.lugar === AMBITO_GENERAL || lugares.some((l) => l.id === sp.lugar)) ? sp.lugar : "";
  const delLugar = (filas ?? []).filter((g) =>
    !lugar ? true : lugar === AMBITO_GENERAL ? g.catalog_id == null : g.catalog_id === lugar,
  );

  const ids = [...new Set((filas ?? []).map((g) => g.created_by))];
  const { data: perfiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };
  const nombre = new Map((perfiles ?? []).map((p) => [p.id, p.full_name || p.email || "—"]));

  const gastos: GastoFila[] = delLugar.map((g) => ({
    id: g.id,
    catalogId: g.catalog_id,
    category: g.category as CategoriaGasto,
    description: g.description,
    amount: Number(g.amount),
    expenseDate: g.expense_date,
    paymentMethod: g.payment_method as MedioPagoGasto | null,
    supplierName: g.supplier_name,
    receiptRef: g.receipt_ref,
    isRecurring: g.is_recurring,
    isDeleted: g.is_deleted,
    deleteReason: g.delete_reason,
    cargadoPor: (nombre.get(g.created_by) ?? "—").replace(/\s*\(.*\)$/, ""),
    puedeEditar: acceso.dueno || g.created_by === acceso.userId,
  }));

  const hoy = hoyArgentina();
  const mesActual = `${hoy.slice(0, 7)}-01`;
  const mesAnterior = sumarDias(mesActual, -1).slice(0, 7);
  const descripcion = new Map((filas ?? []).map((g) => [g.id, `${g.description} (${pesos(Number(g.amount))})`]));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-texto-tenue">Gastos del período</p>
        <p className="text-lg font-semibold tracking-tight text-texto">{periodo.etiqueta}</p>
      </div>
      <Suspense>
        <FiltrosFinanzas
          preset={periodo.preset}
          desde={periodo.desde}
          hasta={periodo.hasta}
          agrupacion={periodo.agrupacion}
          lugar={lugar}
          lugares={lugares}
          mostrarAgrupacion={false}
        />
      </Suspense>

      <GastosManager
        gastos={gastos}
        lugares={lugares}
        hoy={hoy}
        mesAnterior={mesAnterior}
        etiquetaMesAnterior={nombreMes(`${mesAnterior}-01`)}
        etiquetaMesActual={nombreMes(mesActual)}
      />

      <section className="rounded-comp border border-linea bg-superficie p-5">
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-texto">Historial de cambios</h2>
        {(log ?? []).length === 0 ? (
          <p className="text-sm text-texto-tenue">Todavía no hay movimientos.</p>
        ) : (
          <ul className="divide-y divide-linea text-sm">
            {(log ?? []).map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline gap-x-2 py-2">
                <span className="text-texto-tenue">{formatearFechaHora(l.created_at)}</span>
                <span className="text-texto">
                  <strong className="font-medium">{l.actor_email ?? "—"}</strong> {ACCION[l.action] ?? l.action}{" "}
                  {l.entity_type === "acceso" ? "un acceso a estadísticas" : (descripcion.get(l.entity_id) ?? "un gasto")}
                </span>
                {l.reason && <span className="text-texto-sec">· motivo: {l.reason}</span>}
                {l.action === "update" && Array.isArray(l.changes) && (
                  <span className="text-xs text-texto-tenue">
                    ({(l.changes as { field: string }[]).map((c) => CAMPO[c.field] ?? c.field).join(", ")})
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const CAMPO: Record<string, string> = {
  amount: "importe",
  description: "descripción",
  category: "categoría",
  expense_date: "fecha",
  catalog_id: "lugar",
  payment_method: "medio de pago",
  supplier_name: "a quién",
  receipt_ref: "comprobante",
  is_recurring: "fijo",
};
