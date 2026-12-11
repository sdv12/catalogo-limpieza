import { resolverCatalogo } from "@/lib/dal";
import { MarcarVistas } from "@/components/novedades/MarcarVistas";
import { ListaNovedades } from "@/components/novedades/ListaNovedades";

export const metadata = { title: "Novedades — Catálogo" };

export default async function NovedadesPage({
  params,
}: {
  params: Promise<{ catalogo: string }>;
}) {
  const { catalogo: slug } = await params;
  await resolverCatalogo(slug);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <MarcarVistas />
      <div>
        <h1 className="text-xl font-semibold text-texto">Novedades</h1>
        <p className="mt-1 text-sm text-texto-sec">
          Cada vez que se actualiza el panel, se cuenta acá qué cambió y cuándo.
        </p>
      </div>
      <ListaNovedades />
    </div>
  );
}
