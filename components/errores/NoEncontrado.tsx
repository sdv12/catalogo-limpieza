"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, LayoutDashboard } from "lucide-react";
import { PantallaError, claseBoton } from "@/components/errores/PantallaError";
import { BotonVolver } from "@/components/errores/BotonVolver";

/** Pantallas fuera de una tienda/sucursal (no son slugs de catálogo). */
const FUERA_DE_CATALOGO = new Set(["catalogos", "sucursales", "novedades", "instalar", "finanzas"]);

/**
 * 404 que se adapta a dónde estabas: dentro de una tienda/sucursal
 * (/panel/<slug>/...) explica que puede faltar un permiso y ofrece volver
 * al inicio de ese panel; en cualquier otro lado, al inicio general.
 */
export function NoEncontrado({ modo = "pagina" }: { modo?: "pagina" | "panel" }) {
  const partes = usePathname().split("/");
  const slug = partes[1] === "panel" && partes[2] && !FUERA_DE_CATALOGO.has(partes[2]) ? partes[2] : null;
  const enSeccion = slug !== null && partes.length > 3;

  if (enSeccion) {
    return (
      <PantallaError
        modo={modo}
        codigo="404"
        icono={<Compass size={24} />}
        titulo="No encontramos esta sección"
        acciones={
          <>
            <Link href={`/panel/${slug}`} className={claseBoton()}>
              <LayoutDashboard size={16} />
              Ir al inicio de este panel
            </Link>
            <BotonVolver />
          </>
        }
      >
        <p>Perdón: lo que buscás no existe, fue eliminado o tu usuario no tiene permiso para verlo.</p>
        <p>
          Si te falta un permiso, pedíselo al administrador desde “Usuarios”. Si llegaste por un
          enlace del panel, ya estamos trabajando para corregirlo.
        </p>
      </PantallaError>
    );
  }

  return (
    <PantallaError
      modo={modo}
      codigo="404"
      icono={<Compass size={24} />}
      titulo="No encontramos esta página"
      acciones={
        <>
          <Link href="/panel" className={claseBoton()}>
            <Home size={16} />
            Ir al inicio
          </Link>
          <BotonVolver />
        </>
      }
    >
      <p>Perdón: la página que buscás no existe, se movió o tu usuario no tiene acceso a ella.</p>
      <p>
        Si llegaste desde un enlace del panel, ya estamos trabajando para corregirlo. Si creés que
        deberías poder verla, pedile acceso a un administrador.
      </p>
    </PantallaError>
  );
}
