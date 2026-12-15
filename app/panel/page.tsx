import { Footer } from "@/components/layout/Footer";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, ArrowRight, Settings2, Store } from "lucide-react";
import { obtenerPerfil, catalogosDelUsuario } from "@/lib/dal";
import { pedidosNuevosPorCatalogo } from "@/lib/ventas-data";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { TarjetaCatalogo } from "@/components/catalogs/TarjetaCatalogo";
import { Monograma } from "@/components/catalogs/Monograma";
import { Bienvenida, TituloSeccion } from "@/components/catalogs/Bienvenida";
import { TarjetaNovedades } from "@/components/novedades/TarjetaNovedades";
import { AvisoInstalar } from "@/components/app/BotonInstalar";
import { TarjetaFinanzas } from "@/components/finanzas/TarjetaFinanzas";
import { accesoFinanzas, cargarResumenFinanzas } from "@/lib/finanzas/acceso";
import type { Kpis } from "@/lib/finanzas/estadisticas";
import { kpisDeResumen } from "@/lib/finanzas/resumen";
import { hoyArgentina } from "@/lib/finanzas/periodos";
import { cargarEstadoSistema } from "@/lib/sistema-data";
import { advertencias } from "@/lib/sistema";
import { AvisosSistema } from "@/components/sistema/AvisosSistema";

export default async function SelectorCatalogoPage() {
  const perfil = await obtenerPerfil();
  const catalogos = await catalogosDelUsuario();
  const ecommerce = catalogos.filter((c) => c.kind === "ecommerce");
  const sucursales = catalogos.filter((c) => c.kind === "sucursal");

  // Cada uno ve solo lo que tiene asignado. Con un solo lugar, entra directo.
  if (!perfil.is_superadmin) {
    if (catalogos.length === 1) redirect(`/panel/${catalogos[0].slug}`);
    if (ecommerce.length === 0 && sucursales.length > 1) redirect("/panel/sucursales");
  }
  const mostrarSucursales = sucursales.length > 0 || perfil.is_superadmin;
  const hoy = hoyArgentina();

  // Todo en paralelo: pedidos nuevos, estadísticas del mes y estado del sistema.
  const [nuevos, finanzas, estado] = await Promise.all([
    pedidosNuevosPorCatalogo(catalogos.map((c) => c.id)),
    accesoFinanzas().then(async (acceso) => {
      if (!acceso.tiene) return { tiene: false, kpis: null as Kpis | null };
      try {
        const desde = `${hoy.slice(0, 7)}-01`;
        return { tiene: true, kpis: kpisDeResumen(await cargarResumenFinanzas(desde, hoy, null)) as Kpis | null };
      } catch {
        return { tiene: true, kpis: null as Kpis | null };
      }
    }),
    perfil.is_superadmin ? cargarEstadoSistema() : Promise.resolve(null),
  ]);
  const nuevosEnSucursales = sucursales.reduce((t, s) => t + (nuevos[s.id] ?? 0), 0);
  const kpisMes = finanzas.kpis;
  const avisos = estado ? advertencias(estado) : [];
  const nombreMes = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(new Date(`${hoy}T12:00:00Z`));

  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <Bienvenida nombre={perfil.full_name} bajada="Elegí dónde vas a trabajar." />

        {avisos.length > 0 && <AvisosSistema avisos={avisos} />}

        {catalogos.length === 0 && !perfil.is_superadmin ? (
          <div className="mt-10 rounded-comp border border-dashed border-linea-fuerte bg-superficie px-6 py-10 text-center text-sm text-texto-sec">
            Todavía no tenés acceso a ningún lugar. Pedile a un administrador que te agregue.
          </div>
        ) : (
          <div className="mt-10 space-y-10">
            {ecommerce.length > 0 && (
              <section>
                <TituloSeccion>Tiendas online</TituloSeccion>
                <div className="grid gap-4 sm:grid-cols-2">
                  {ecommerce.map((c) => (
                    <TarjetaCatalogo key={c.id} catalogo={c} pedidosNuevos={nuevos[c.id] ?? 0} />
                  ))}
                </div>
              </section>
            )}

            {mostrarSucursales && (
              <section>
                <TituloSeccion>Locales</TituloSeccion>
                <Link
                  href="/panel/sucursales"
                  className="group flex flex-col gap-5 rounded-comp border border-linea bg-superficie p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-linea-fuerte hover:shadow-[0_10px_24px_-12px_rgba(16,24,40,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario sm:flex-row sm:items-center"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-[0.8rem] border border-linea bg-superficie-sec text-texto-sec">
                    <Store size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[17px] font-semibold tracking-tight text-texto">
                      Sucursales
                      {nuevosEnSucursales > 0 && (
                        <span className="rounded-full bg-error/10 px-2.5 py-0.5 text-xs font-medium text-error">
                          {nuevosEnSucursales} {nuevosEnSucursales === 1 ? "pedido nuevo" : "pedidos nuevos"}
                        </span>
                      )}
                    </p>
                    {sucursales.length === 0 ? (
                      <p className="mt-0.5 text-sm text-texto-tenue">Todavía no hay sucursales</p>
                    ) : (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {sucursales.slice(0, 4).map((s) => (
                          <span
                            key={s.id}
                            className="flex items-center gap-2 rounded-full border border-linea bg-fondo py-1 pl-1 pr-3 text-sm text-texto-sec"
                          >
                            <Monograma nombre={s.name} clave={s.slug} tamano="sm" className="size-6 rounded-full text-[10px]" />
                            {s.name.replace(/^sucursal\s+/i, "")}
                          </span>
                        ))}
                        {sucursales.length > 4 && (
                          <span className="rounded-full border border-linea px-3 py-1 text-sm text-texto-tenue">
                            +{sucursales.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="hidden items-center gap-1.5 text-sm text-texto-tenue transition group-hover:text-texto sm:flex">
                    {sucursales.length === 1 ? "1 sucursal" : `${sucursales.length} sucursales`}
                    <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </section>
            )}
          </div>
        )}

        {finanzas.tiene && (
          <section className="mt-10">
            <TituloSeccion>Administración</TituloSeccion>
            <TarjetaFinanzas kpis={kpisMes} mes={nombreMes} />
          </section>
        )}

        <section className="mt-10">
          <TituloSeccion>Novedades del panel</TituloSeccion>
          <TarjetaNovedades />
        </section>

        <div className="mt-6">
          <AvisoInstalar />
        </div>

        {perfil.is_superadmin && (
          <div className="mt-10 flex flex-wrap gap-2">
          <Link
            href="/panel/catalogos"
            className="inline-flex items-center gap-2 rounded-comp-sm border border-linea bg-superficie px-3.5 py-2 text-sm text-texto-sec transition hover:border-linea-fuerte hover:text-texto"
          >
            <Settings2 size={15} />
            Administrar tiendas, sucursales y usuarios
          </Link>
          <Link
            href="/panel/sistema"
            className="inline-flex items-center gap-2 rounded-comp-sm border border-linea bg-superficie px-3.5 py-2 text-sm text-texto-sec transition hover:border-linea-fuerte hover:text-texto"
          >
            <Activity size={15} />
            Estado del sistema
          </Link>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
