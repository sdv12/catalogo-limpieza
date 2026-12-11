import { COLOR, pesos, porcentaje } from "@/components/finanzas/formato";

/**
 * Barras horizontales de una sola serie (gastos por categoría, medios de
 * cobro, canales): nombre, barra y valor siempre visibles.
 */
export function BarrasRanking({
  filas,
  color = COLOR.ventas,
  vacio,
}: {
  filas: { nombre: string; valor: number; pct?: number | null; detalle?: string }[];
  color?: string;
  vacio: string;
}) {
  if (filas.length === 0) return <p className="text-sm text-texto-tenue">{vacio}</p>;
  const max = Math.max(...filas.map((f) => f.valor), 1);
  return (
    <ul className="space-y-2.5">
      {filas.map((f) => (
        <li key={f.nombre} title={`${f.nombre}: ${pesos(f.valor)}${f.pct != null ? ` (${porcentaje(f.pct)})` : ""}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-texto">{f.nombre}</span>
            <span className="shrink-0 tabular-nums text-texto">
              {pesos(f.valor)}
              {f.pct != null && <span className="ml-1.5 text-xs text-texto-tenue">{porcentaje(f.pct)}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-superficie-sec">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.max(2, (f.valor / max) * 100)}%`, background: color, printColorAdjust: "exact" }}
            />
          </div>
          {f.detalle && <p className="mt-0.5 text-xs text-texto-tenue">{f.detalle}</p>}
        </li>
      ))}
    </ul>
  );
}
