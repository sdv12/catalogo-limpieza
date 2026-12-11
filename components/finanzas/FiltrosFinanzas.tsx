"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Select, Input } from "@/components/ui/Field";
import {
  AGRUPACIONES,
  ETIQUETA_AGRUPACION,
  ETIQUETA_PRESET,
  PRESETS,
  type Agrupacion,
  type Preset,
} from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL } from "@/lib/finanzas/constantes";

type Lugar = { id: string; name: string; kind: string };

/** Período, agrupación y tienda/sucursal, ligados a la URL (los comparten Resumen, Gastos, PDF y Excel). */
export function FiltrosFinanzas({
  preset,
  desde,
  hasta,
  agrupacion,
  lugar,
  lugares,
  mostrarAgrupacion = true,
}: {
  preset: Preset;
  desde: string;
  hasta: string;
  agrupacion: Agrupacion;
  lugar: string;
  lugares: Lugar[];
  mostrarAgrupacion?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [d, setD] = useState(desde);
  const [h, setH] = useState(hasta);

  const ir = (cambios: Record<string, string | null>) => {
    const q = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(cambios)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    router.push(`${pathname}?${q.toString()}`);
  };

  const rapidos = PRESETS.filter((p) => p !== "personalizado");

  return (
    <div className="space-y-3 print:hidden">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {[...rapidos, "personalizado" as const].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() =>
              ir(p === "personalizado" ? { p, desde: d, hasta: h, ag: null } : { p, desde: null, hasta: null, ag: null })
            }
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm transition",
              preset === p
                ? "border-primario bg-primario-suave text-primario-fuerte"
                : "border-linea bg-superficie text-texto-sec hover:border-linea-fuerte hover:text-texto",
            )}
          >
            {ETIQUETA_PRESET[p]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {preset === "personalizado" && (
          <>
            <label className="text-xs text-texto-sec">
              Desde
              <Input type="date" value={d} onChange={(e) => setD(e.target.value)} className="mt-0.5 w-40" />
            </label>
            <label className="text-xs text-texto-sec">
              Hasta
              <Input type="date" value={h} onChange={(e) => setH(e.target.value)} className="mt-0.5 w-40" />
            </label>
            <button
              type="button"
              onClick={() => ir({ p: "personalizado", desde: d, hasta: h })}
              className="h-10 rounded-comp-sm border border-linea bg-superficie px-3 text-sm font-medium text-texto hover:bg-superficie-sec"
            >
              Aplicar
            </button>
          </>
        )}
        {mostrarAgrupacion && (
          <Select
            value={agrupacion}
            onChange={(e) => ir({ ag: e.target.value })}
            aria-label="Agrupar"
            className="w-36"
          >
            {AGRUPACIONES.map((a) => (
              <option key={a} value={a}>
                {ETIQUETA_AGRUPACION[a]}
              </option>
            ))}
          </Select>
        )}
        <Select
          value={lugar}
          onChange={(e) => ir({ lugar: e.target.value || null })}
          aria-label="Tienda o sucursal"
          className="w-56"
        >
          <option value="">Toda la empresa</option>
          <option value={AMBITO_GENERAL}>Solo gastos generales</option>
          {lugares.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
              {l.kind === "sucursal" ? " (sucursal)" : ""}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
