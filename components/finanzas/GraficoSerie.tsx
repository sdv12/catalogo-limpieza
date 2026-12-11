"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { COLOR, pesos, pesosCorto } from "@/components/finanzas/formato";

type Punto = { clave: string; etiqueta: string; ventas: number; cobrado: number; gastos: number; resultado: number };

/** Escala "linda" para el eje: 0 … máximo redondeado, 4 divisiones. */
function escala(max: number) {
  if (max <= 0) return { tope: 1, pasos: [0] };
  const bruto = max / 4;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto) ?? bruto;
  const tope = paso * Math.ceil(max / paso);
  return { tope, pasos: Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso) };
}

/**
 * Ventas vs gastos por período (columnas agrupadas, un solo eje en pesos).
 * Al pasar el mouse: cobrado y resultado de ese período. Con "Ver tabla" se
 * ven todos los números (accesible y para imprimir).
 */
export function GraficoSerie({ datos }: { datos: Punto[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);
  const { tope, pasos } = escala(Math.max(...datos.map((d) => Math.max(d.ventas, d.gastos)), 0));
  const alto = 220;
  const anchoGrupo = Math.max(28, Math.min(72, 720 / Math.max(datos.length, 1)));
  const barra = Math.min(24, (anchoGrupo - 10) / 2);
  const ancho = anchoGrupo * datos.length;
  const y = (v: number) => alto - (v / tope) * alto;
  const cadaCuanto = Math.ceil(datos.length / 12); // etiquetas del eje sin amontonarse
  const p = activo != null ? datos[activo] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-texto-sec">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: COLOR.ventas }} /> Ventas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: COLOR.gastos }} /> Gastos
        </span>
        <button
          type="button"
          onClick={() => setTabla((v) => !v)}
          className="ml-auto text-xs text-primario hover:underline print:hidden"
        >
          {tabla ? "Ver gráfico" : "Ver tabla"}
        </button>
      </div>

      {tabla ? (
        <div className="tabla-scroll max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-superficie">
              <tr className="border-b border-linea text-left text-[11px] uppercase tracking-wide text-texto-sec">
                <th className="py-2 pr-2">Período</th>
                <th className="py-2 pr-2 text-right">Ventas</th>
                <th className="py-2 pr-2 text-right">Cobrado</th>
                <th className="py-2 pr-2 text-right">Gastos</th>
                <th className="py-2 text-right">Resultado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((d) => (
                <tr key={d.clave} className="border-b border-linea tabular-nums">
                  <td className="py-1.5 pr-2 text-texto-sec">{d.etiqueta}</td>
                  <td className="py-1.5 pr-2 text-right">{pesos(d.ventas)}</td>
                  <td className="py-1.5 pr-2 text-right">{pesos(d.cobrado)}</td>
                  <td className="py-1.5 pr-2 text-right">{pesos(d.gastos)}</td>
                  <td className={cn("py-1.5 text-right font-medium", d.resultado < 0 ? "text-error" : "text-texto")}>
                    {pesos(d.resultado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative flex">
          {/* eje Y */}
          <div className="relative w-14 shrink-0 text-right text-[11px] tabular-nums text-texto-tenue" style={{ height: alto }}>
            {pasos.map((v) => (
              <span key={v} className="absolute right-2 -translate-y-1/2" style={{ top: y(v) }}>
                {pesosCorto(v)}
              </span>
            ))}
          </div>
          <div className="tabla-scroll min-w-0 flex-1 overflow-x-auto pb-1">
            <svg
              width={Math.max(ancho, 100)}
              height={alto + 24}
              role="img"
              aria-label="Ventas y gastos por período"
              className="block overflow-visible"
              onMouseLeave={() => setActivo(null)}
            >
              {pasos.map((v) => (
                <line key={v} x1={0} x2={ancho} y1={y(v)} y2={y(v)} stroke="var(--linea)" strokeWidth={v === 0 ? 1 : 1} strokeDasharray={v === 0 ? undefined : "2 4"} />
              ))}
              {datos.map((d, i) => {
                const x0 = i * anchoGrupo + (anchoGrupo - (barra * 2 + 2)) / 2;
                const col = (valor: number, x: number, color: string) => {
                  const h = alto - y(valor);
                  if (h <= 0) return null;
                  const r = Math.min(4, h, barra / 2);
                  // 4px redondeado arriba, recto en la base
                  return (
                    <path
                      d={`M${x},${alto} V${alto - h + r} Q${x},${alto - h} ${x + r},${alto - h} H${x + barra - r} Q${x + barra},${alto - h} ${x + barra},${alto - h + r} V${alto} Z`}
                      fill={color}
                      opacity={activo == null || activo === i ? 1 : 0.35}
                    />
                  );
                };
                return (
                  <g key={d.clave}>
                    {activo === i && <rect x={i * anchoGrupo} y={0} width={anchoGrupo} height={alto} fill="var(--superficie-sec)" />}
                    {col(d.ventas, x0, COLOR.ventas)}
                    {col(d.gastos, x0 + barra + 2, COLOR.gastos)}
                    {i % cadaCuanto === 0 && (
                      <text x={i * anchoGrupo + anchoGrupo / 2} y={alto + 16} textAnchor="middle" fontSize={11} fill="var(--texto-tenue)">
                        {d.etiqueta}
                      </text>
                    )}
                    {/* zona de hover más grande que la barra */}
                    <rect
                      x={i * anchoGrupo}
                      y={0}
                      width={anchoGrupo}
                      height={alto + 24}
                      fill="transparent"
                      onMouseEnter={() => setActivo(i)}
                      onFocus={() => setActivo(i)}
                      tabIndex={0}
                      aria-label={`${d.etiqueta}: ventas ${pesos(d.ventas)}, gastos ${pesos(d.gastos)}`}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
          {p && (
            <div className="pointer-events-none absolute right-2 top-0 z-10 w-52 rounded-comp-sm border border-linea bg-superficie p-3 text-xs shadow-[0_10px_24px_-12px_rgba(16,24,40,0.3)]">
              <p className="mb-1.5 font-semibold text-texto">{p.etiqueta}</p>
              {[
                ["Ventas", p.ventas, COLOR.ventas],
                ["Gastos", p.gastos, COLOR.gastos],
                ["Cobrado", p.cobrado, null],
                ["Resultado", p.resultado, null],
              ].map(([n, v, c]) => (
                <p key={n as string} className="flex items-center justify-between gap-3 py-0.5 text-texto-sec">
                  <span className="flex items-center gap-1.5">
                    {c ? <span className="size-2 rounded-[2px]" style={{ background: c as string }} /> : <span className="size-2" />}
                    {n as string}
                  </span>
                  <span className={cn("tabular-nums text-texto", n === "Resultado" && (v as number) < 0 && "text-error")}>
                    {pesos(v as number)}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
