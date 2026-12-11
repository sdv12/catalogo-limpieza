import { Suspense } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { armarInforme, queryInforme, type ParamsInforme } from "@/lib/finanzas/informe";
import { exigirFinanzas } from "@/lib/finanzas/acceso";
import { FiltrosFinanzas } from "@/components/finanzas/FiltrosFinanzas";
import { InformeFinanzas } from "@/components/finanzas/InformeFinanzas";

export const metadata = { title: "Estadísticas" };

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<ParamsInforme> }) {
  await exigirFinanzas(); // el layout ya lo exige, pero la página carga en paralelo
  const sp = await searchParams;
  const { periodo, lugares, lugar, lugarEtiqueta, estadisticas, anterior } = await armarInforme(sp);
  const q = queryInforme({ ...sp, p: periodo.preset, desde: periodo.desde, hasta: periodo.hasta, ag: periodo.agrupacion, lugar });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-texto-tenue">{lugarEtiqueta}</p>
          <p className="text-lg font-semibold tracking-tight text-texto">{periodo.etiqueta}</p>
        </div>
        <div className="flex gap-2">
          <a
            href={`/imprimir/finanzas?${q}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-comp-sm border border-linea bg-superficie px-3.5 text-sm font-medium text-texto transition hover:border-linea-fuerte hover:bg-superficie-sec"
          >
            <Printer size={16} />
            Informe / PDF
          </a>
          <a
            href={`/api/finanzas/excel?${q}`}
            className="inline-flex h-10 items-center gap-2 rounded-comp-sm border border-linea bg-superficie px-3.5 text-sm font-medium text-texto transition hover:border-linea-fuerte hover:bg-superficie-sec"
          >
            <FileSpreadsheet size={16} />
            Excel
          </a>
        </div>
      </div>

      <Suspense>
        <FiltrosFinanzas
          preset={periodo.preset}
          desde={periodo.desde}
          hasta={periodo.hasta}
          agrupacion={periodo.agrupacion}
          lugar={lugar}
          lugares={lugares}
        />
      </Suspense>

      <InformeFinanzas e={estadisticas} anterior={anterior} lugarEtiqueta={lugarEtiqueta} />
    </div>
  );
}
