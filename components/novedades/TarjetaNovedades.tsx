"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { NOVEDADES } from "@/content/novedades";
import { useNovedadesSinVer } from "@/components/novedades/visto";

const FECHA = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" });

/** Lo último que cambió en el panel, en el inicio. Lleva a /panel/novedades. */
export function TarjetaNovedades() {
  const sinVer = useNovedadesSinVer();
  const n = NOVEDADES[0];
  if (!n) return null;
  const visibles = n.cambios.slice(0, 3);
  const resto = n.cambios.length - visibles.length;

  return (
    <Link
      href="/panel/novedades"
      className="group block rounded-comp border border-linea bg-superficie p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-linea-fuerte hover:shadow-[0_10px_24px_-12px_rgba(16,24,40,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
    >
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[0.8rem] border border-primario/20 bg-primario-suave/60 text-primario-fuerte">
          <Sparkles size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texto-tenue">
            <time dateTime={n.fecha}>{FECHA.format(new Date(`${n.fecha}T12:00:00Z`))}</time>
            <span className="text-linea-fuerte">·</span>
            <span>versión {n.version}</span>
            {sinVer && (
              <span className="rounded-full bg-error/10 px-2 py-0.5 text-xs font-medium text-error">Nuevo</span>
            )}
          </p>
          <p className="mt-1 text-[17px] font-semibold tracking-tight text-texto">{n.titulo}</p>
          <ul className="mt-3 space-y-1.5">
            {visibles.map((c) => (
              <li key={c} className="flex gap-2.5 text-sm leading-relaxed text-texto-sec">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primario/70" />
                <span className="line-clamp-2">{c}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primario">
            {resto > 0 ? `Ver ${resto} ${resto === 1 ? "cambio más" : "cambios más"} y el historial` : "Ver el historial completo"}
            <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
          </p>
        </div>
      </div>
    </Link>
  );
}
