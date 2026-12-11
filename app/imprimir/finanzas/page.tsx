import { notFound } from "next/navigation";
import { accesoFinanzas } from "@/lib/finanzas/acceso";
import { armarInforme, type ParamsInforme } from "@/lib/finanzas/informe";
import { InformeFinanzas } from "@/components/finanzas/InformeFinanzas";
import { BarraPedido } from "@/app/imprimir/[catalogo]/pedido/[id]/BarraPedido";

export const metadata = { title: "Informe de estadísticas" };

export default async function InformeImprimible({ searchParams }: { searchParams: Promise<ParamsInforme> }) {
  const acceso = await accesoFinanzas();
  if (!acceso.tiene) notFound();
  const sp = await searchParams;
  const { periodo, lugarEtiqueta, estadisticas, anterior } = await armarInforme(sp);
  const generado = new Intl.DateTimeFormat("es-AR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Argentina/Cordoba",
  }).format(new Date());

  return (
    <>
      <BarraPedido volver={`/panel/finanzas?${new URLSearchParams(sp as Record<string, string>)}`} titulo="Informe de estadísticas" />
      <div className="mx-auto max-w-[210mm] p-3 sm:p-6 print:max-w-none print:p-0">
        <div className="papel p-5 sm:p-8 print:p-0">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[#e6e8ec] pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.08em] text-[#8a929c]">Informe de estadísticas</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#111]">{periodo.etiqueta}</h1>
              <p className="text-sm text-[#5c6570]">{lugarEtiqueta}</p>
            </div>
            <p className="text-right text-xs text-[#8a929c]">
              Comparado con {periodo.anterior.desde} a {periodo.anterior.hasta}
              <br />
              Generado el {generado}
            </p>
          </header>
          <InformeFinanzas e={estadisticas} anterior={anterior} lugarEtiqueta={lugarEtiqueta} />
          <p className="mt-6 text-center text-[11px] text-[#8a929c]">Documento interno · información confidencial de la empresa</p>
        </div>
      </div>
    </>
  );
}
