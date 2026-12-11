"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Copy, Pencil, Plus, Repeat } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input, Label, Select, FieldHint } from "@/components/ui/Field";
import { notificar } from "@/lib/ui";
import { cn } from "@/lib/cn";
import { parsearNumero } from "@/lib/validation/product";
import {
  CATEGORIAS_GASTO,
  ETIQUETA_CATEGORIA_GASTO,
  ETIQUETA_MEDIO_PAGO_GASTO,
  MEDIOS_PAGO_GASTO,
  type CategoriaGasto,
  type MedioPagoGasto,
} from "@/lib/finanzas/constantes";
import { pesos } from "@/components/finanzas/formato";
import { anularGasto, copiarFijos, guardarGasto } from "@/app/panel/finanzas/actions";

export type GastoFila = {
  id: string;
  catalogId: string | null;
  category: CategoriaGasto;
  description: string;
  amount: number;
  expenseDate: string;
  paymentMethod: MedioPagoGasto | null;
  supplierName: string | null;
  receiptRef: string | null;
  isRecurring: boolean;
  isDeleted: boolean;
  deleteReason: string | null;
  cargadoPor: string;
  puedeEditar: boolean;
};

type Lugar = { id: string; name: string; kind: string };

const FECHA = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });
const fecha = (s: string) => FECHA.format(new Date(`${s}T12:00:00Z`));

function FormGasto({
  inicial,
  lugares,
  hoy,
  onListo,
}: {
  inicial: GastoFila | null;
  lugares: Lugar[];
  hoy: string;
  onListo: () => void;
}) {
  const [f, setF] = useState({
    catalogId: inicial?.catalogId ?? "",
    category: inicial?.category ?? ("" as CategoriaGasto | ""),
    description: inicial?.description ?? "",
    amount: inicial ? String(inicial.amount) : "",
    expenseDate: inicial?.expenseDate ?? hoy,
    paymentMethod: inicial?.paymentMethod ?? "",
    supplierName: inicial?.supplierName ?? "",
    receiptRef: inicial?.receiptRef ?? "",
    isRecurring: inicial?.isRecurring ?? false,
  });
  const [ocupado, setOcupado] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function guardar() {
    setOcupado(true);
    const r = await guardarGasto(inicial?.id ?? null, {
      catalogId: f.catalogId || null,
      category: f.category as CategoriaGasto,
      description: f.description,
      amount: parsearNumero(f.amount) ?? 0,
      expenseDate: f.expenseDate,
      paymentMethod: (f.paymentMethod || null) as MedioPagoGasto | null,
      supplierName: f.supplierName || null,
      receiptRef: f.receiptRef || null,
      isRecurring: f.isRecurring,
    });
    setOcupado(false);
    if (notificar(r)) onListo();
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label requerido>Categoría</Label>
          <Select value={f.category} onChange={(e) => set("category", e.target.value as CategoriaGasto)}>
            <option value="">Elegí…</option>
            {CATEGORIAS_GASTO.map((c) => (
              <option key={c} value={c}>
                {ETIQUETA_CATEGORIA_GASTO[c]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>De dónde es</Label>
          <Select value={f.catalogId} onChange={(e) => set("catalogId", e.target.value)}>
            <option value="">General de la empresa</option>
            {lugares.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div>
        <Label requerido>Descripción</Label>
        <Input
          value={f.description}
          maxLength={200}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Ej: sueldo de Lucía, alquiler local Centro, luz de noviembre…"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label requerido>Importe</Label>
          <Input inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0,00" />
        </div>
        <div>
          <Label requerido>Fecha</Label>
          <Input type="date" value={f.expenseDate} onChange={(e) => set("expenseDate", e.target.value)} />
        </div>
        <div>
          <Label>Cómo se pagó</Label>
          <Select value={f.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
            <option value="">—</option>
            {MEDIOS_PAGO_GASTO.map((m) => (
              <option key={m} value={m}>
                {ETIQUETA_MEDIO_PAGO_GASTO[m]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>A quién se le pagó</Label>
          <Input value={f.supplierName} maxLength={120} onChange={(e) => set("supplierName", e.target.value)} placeholder="Opcional" />
        </div>
        <div>
          <Label>N° de comprobante</Label>
          <Input value={f.receiptRef} maxLength={60} onChange={(e) => set("receiptRef", e.target.value)} placeholder="Opcional" />
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm text-texto">
        <input type="checkbox" checked={f.isRecurring} onChange={(e) => set("isRecurring", e.target.checked)} className="mt-0.5" />
        <span>
          Es un gasto fijo de todos los meses
          <span className="block text-xs text-texto-sec">
            Sueldos, alquiler, servicios… Se pueden copiar al mes siguiente con un clic.
          </span>
        </span>
      </label>
      <div className="flex justify-end gap-2 pt-1">
        <Button variante="secundario" onClick={onListo} disabled={ocupado}>
          Cancelar
        </Button>
        <Button onClick={guardar} disabled={ocupado}>
          {inicial ? "Guardar cambios" : "Cargar gasto"}
        </Button>
      </div>
    </div>
  );
}

export function GastosManager({
  gastos,
  lugares,
  hoy,
  mesAnterior,
  etiquetaMesAnterior,
  etiquetaMesActual,
}: {
  gastos: GastoFila[];
  lugares: Lugar[];
  hoy: string;
  mesAnterior: string;
  etiquetaMesAnterior: string;
  etiquetaMesActual: string;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState<GastoFila | "nuevo" | null>(null);
  const [anulando, setAnulando] = useState<GastoFila | null>(null);
  const [motivo, setMotivo] = useState("");
  const [verAnulados, setVerAnulados] = useState(false);
  const nombreLugar = new Map(lugares.map((l) => [l.id, l.name]));
  const visibles = gastos.filter((g) => verAnulados || !g.isDeleted);
  const total = gastos.filter((g) => !g.isDeleted).reduce((t, g) => t + g.amount, 0);
  const anulados = gastos.filter((g) => g.isDeleted).length;

  const listo = () => {
    setEditando(null);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setEditando("nuevo")}>
          <Plus size={16} />
          Cargar gasto
        </Button>
        <Button
          variante="secundario"
          onClick={async () => {
            if (!window.confirm(`¿Copiar los gastos fijos de ${etiquetaMesAnterior} a ${etiquetaMesActual}? Después revisá los importes.`)) return;
            if (notificar(await copiarFijos(mesAnterior))) router.refresh();
          }}
        >
          <Copy size={16} />
          Copiar fijos de {etiquetaMesAnterior}
        </Button>
        <p className="ml-auto text-sm text-texto-sec">
          Total del período <span className="text-lg font-semibold tabular-nums text-texto">{pesos(total)}</span>
        </p>
      </div>

      {visibles.length === 0 ? (
        <div className="rounded-comp border border-dashed border-linea-fuerte bg-superficie px-6 py-10 text-center text-sm text-texto-sec">
          No hay gastos cargados en este período.
        </div>
      ) : (
        <div className="tabla-scroll rounded-comp border border-linea bg-superficie">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-linea text-left text-[11px] uppercase tracking-wide text-texto-sec">
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Gasto</th>
                <th className="px-3 py-2">De dónde</th>
                <th className="px-3 py-2">Pago</th>
                <th className="px-3 py-2 text-right">Importe</th>
                <th className="w-16 px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((g) => (
                <tr key={g.id} className={cn("border-b border-linea align-top", g.isDeleted && "opacity-55")}>
                  <td className="whitespace-nowrap px-3 py-2 text-texto-sec">{fecha(g.expenseDate)}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1.5 text-texto">
                      {g.description}
                      {g.isRecurring && <Repeat size={12} className="text-texto-tenue" aria-label="fijo" />}
                    </span>
                    <span className="block text-xs text-texto-tenue">
                      {ETIQUETA_CATEGORIA_GASTO[g.category]}
                      {g.supplierName && ` · ${g.supplierName}`}
                      {g.receiptRef && ` · comp. ${g.receiptRef}`}
                      {` · cargó ${g.cargadoPor}`}
                    </span>
                    {g.isDeleted && <span className="block text-xs text-error">Anulado: {g.deleteReason}</span>}
                  </td>
                  <td className="px-3 py-2 text-texto-sec">{g.catalogId ? nombreLugar.get(g.catalogId) : "Empresa"}</td>
                  <td className="px-3 py-2 text-texto-sec">{g.paymentMethod ? ETIQUETA_MEDIO_PAGO_GASTO[g.paymentMethod] : "—"}</td>
                  <td className={cn("px-3 py-2 text-right font-medium tabular-nums", g.isDeleted ? "line-through" : "text-texto")}>
                    {pesos(g.amount)}
                  </td>
                  <td className="px-3 py-2">
                    {g.puedeEditar && !g.isDeleted && (
                      <div className="flex justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => setEditando(g)}
                          className="rounded-comp-sm p-1 text-texto-sec hover:bg-superficie-sec hover:text-texto"
                          aria-label="Editar gasto"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMotivo("");
                            setAnulando(g);
                          }}
                          className="rounded-comp-sm p-1 text-texto-sec hover:bg-error-suave hover:text-error"
                          aria-label="Anular gasto"
                        >
                          <Ban size={14} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {anulados > 0 && (
        <button type="button" onClick={() => setVerAnulados((v) => !v)} className="text-xs text-primario hover:underline">
          {verAnulados ? "Ocultar anulados" : `Ver ${anulados} ${anulados === 1 ? "gasto anulado" : "gastos anulados"}`}
        </button>
      )}

      <Modal
        abierto={editando != null}
        onCerrar={() => setEditando(null)}
        titulo={editando === "nuevo" ? "Cargar gasto" : "Editar gasto"}
        ancho="lg"
      >
        {editando != null && (
          <FormGasto inicial={editando === "nuevo" ? null : editando} lugares={lugares} hoy={hoy} onListo={listo} />
        )}
      </Modal>

      <Modal abierto={anulando != null} onCerrar={() => setAnulando(null)} titulo="Anular gasto" ancho="sm">
        <div className="space-y-3">
          <p className="text-sm text-texto-sec">
            {anulando?.description} · {anulando && pesos(anulando.amount)}. No se borra: queda anulado en el historial
            con el motivo.
          </p>
          <div>
            <Label requerido>Motivo</Label>
            <Input autoFocus value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej: cargado dos veces" />
            <FieldHint>Queda registrado con tu nombre.</FieldHint>
          </div>
          <div className="flex justify-end gap-2">
            <Button variante="secundario" onClick={() => setAnulando(null)}>
              Volver
            </Button>
            <Button
              variante="peligro"
              disabled={motivo.trim().length < 3}
              onClick={async () => {
                if (anulando && notificar(await anularGasto(anulando.id, motivo))) {
                  setAnulando(null);
                  router.refresh();
                }
              }}
            >
              Anular
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
