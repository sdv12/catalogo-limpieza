import Link from "next/link";
import { ChevronLeft, Settings2 } from "lucide-react";
import { obtenerPerfil, catalogosDelUsuario } from "@/lib/dal";
import { pedidosNuevosPorCatalogo } from "@/lib/ventas-data";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { Footer } from "@/components/layout/Footer";
import { TarjetaCatalogo } from "@/components/catalogs/TarjetaCatalogo";
import { TituloSeccion } from "@/components/catalogs/Bienvenida";

export const metadata = { title: "Sucursales" };

export default async function SucursalesPage() {
  const perfil = await obtenerPerfil();
  const catalogos = await catalogosDelUsuario();
  const sucursales = catalogos.filter((c) => c.kind === "sucursal");
  // Si solo tiene sucursales, el inicio lo trae directo acá: no mostrar "volver" a una pantalla que lo redirige.
  const tieneInicio = perfil.is_superadmin || catalogos.some((c) => c.kind === "ecommerce");
  const nuevos = await pedidosNuevosPorCatalogo(sucursales.map((c) => c.id));

  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {tieneInicio && (
          <Link
            href="/panel"
            className="mb-5 inline-flex items-center gap-1 text-sm text-texto-tenue transition hover:text-texto"
          >
            <ChevronLeft size={16} />
            Inicio
          </Link>
        )}
        <h1 className="text-[28px] font-semibold tracking-tight text-texto">Sucursales</h1>
        <p className="mt-1.5 text-[15px] text-texto-sec">
          Cada local tiene sus propios productos, precios, clientes, stock, ventas y caja.
        </p>

        <section className="mt-10">
          <TituloSeccion>
            {sucursales.length === 1 ? "1 sucursal" : `${sucursales.length} sucursales`}
          </TituloSeccion>
          {sucursales.length === 0 ? (
            <div className="rounded-comp border border-dashed border-linea-fuerte bg-superficie px-6 py-10 text-center text-sm text-texto-sec">
              {perfil.is_superadmin
                ? "Todavía no hay sucursales. Creala desde «Administrar tiendas, sucursales y usuarios» eligiendo el tipo Sucursal."
                : "No tenés acceso a ninguna sucursal."}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {sucursales.map((c) => (
                <TarjetaCatalogo key={c.id} catalogo={c} pedidosNuevos={nuevos[c.id] ?? 0} />
              ))}
            </div>
          )}
        </section>

        {perfil.is_superadmin && (
          <Link
            href="/panel/catalogos"
            className="mt-10 inline-flex items-center gap-2 rounded-comp-sm border border-linea bg-superficie px-3.5 py-2 text-sm text-texto-sec transition hover:border-linea-fuerte hover:text-texto"
          >
            <Settings2 size={15} />
            Administrar tiendas, sucursales y usuarios
          </Link>
        )}
      </main>
      <Footer />
    </div>
  );
}
