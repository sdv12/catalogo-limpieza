import Link from "next/link";
import { ArrowRight, BarChart3, Lock } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Kpis } from "@/lib/finanzas/estadisticas";
import { pesos } from "@/components/finanzas/formato";

/** Acceso a Estadísticas y gastos en el inicio, con el resumen del mes. */
export function TarjetaFinanzas({ kpis, mes }: { kpis: Kpis | null; mes: string }) {
  return (
    <Link
      href="/panel/finanzas"
      className="group block rounded-comp border border-linea bg-superficie p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-linea-fuerte hover:shadow-[0_10px_24px_-12px_rgba(16,24,40,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4 sm:w-64">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[0.8rem] border border-[#d5dbf8] bg-[#eceffd] text-[#3b47a6]">
            <BarChart3 size={20} />
          </span>
          <div>
            <p className="text-[17px] font-semibold tracking-tight text-texto">Estadísticas y gastos</p>
            <p className="flex items-center gap-1 text-xs text-texto-tenue">
              <Lock size={11} />
              Solo dueños y designados
            </p>
          </div>
        </div>
        {kpis ? (
          <dl className="grid flex-1 grid-cols-3 gap-3 text-sm">
            {[
              ["Ventas", kpis.ventas],
              ["Gastos", kpis.gastos],
              ["Resultado", kpis.resultado],
            ].map(([n, v]) => (
              <div key={n as string}>
                <dt className="text-xs text-texto-tenue">
                  {n as string} <span className="hidden sm:inline">de {mes}</span>
                </dt>
                <dd className={cn("font-semibold tabular-nums", (v as number) < 0 ? "text-error" : "text-texto")}>
                  {pesos(v as number)}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="flex-1 text-sm text-texto-sec">Gastos de la empresa, resultados e informes por día, semana o mes.</p>
        )}
        <ArrowRight size={18} className="hidden shrink-0 text-texto-tenue transition group-hover:translate-x-0.5 group-hover:text-texto sm:block" />
      </div>
    </Link>
  );
}
