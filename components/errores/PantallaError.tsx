import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Pantalla de error común (404, error inesperado, sin conexión). Sin hooks:
 * la usan tanto componentes de servidor como de cliente.
 * - "pagina": ocupa toda la pantalla (fuera de una tienda/sucursal).
 * - "panel": dentro del panel de una tienda/sucursal (se mantiene el menú).
 */
export function PantallaError({
  codigo,
  icono,
  titulo,
  children,
  acciones,
  pie,
  modo = "pagina",
}: {
  codigo: string;
  icono: ReactNode;
  titulo: string;
  children: ReactNode;
  acciones: ReactNode;
  pie?: ReactNode;
  modo?: "pagina" | "panel";
}) {
  return (
    <main
      className={cn(
        "flex flex-1 items-center justify-center px-5",
        modo === "pagina" ? "min-h-screen py-16" : "py-16 sm:py-24",
      )}
    >
      <div className="relative w-full max-w-md text-center">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-14 select-none text-[120px] font-semibold leading-none tracking-tighter text-linea/70 sm:-top-16 sm:text-[150px]"
        >
          {codigo}
        </span>
        <div className="relative">
          <span className="mx-auto flex size-14 items-center justify-center rounded-[1rem] border border-linea bg-superficie text-texto-sec shadow-[0_8px_24px_-12px_rgba(16,24,40,0.18)]">
            {icono}
          </span>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-texto">{titulo}</h1>
          <div className="mx-auto mt-3 max-w-sm space-y-2 text-[15px] leading-relaxed text-texto-sec">
            {children}
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">{acciones}</div>
          {pie && <div className="mt-8 text-xs text-texto-tenue">{pie}</div>}
        </div>
      </div>
    </main>
  );
}

/** Botón/enlace con el estilo del panel (sin depender de componentes cliente). */
export function claseBoton(variante: "primario" | "secundario" = "primario") {
  return cn(
    "inline-flex h-10 items-center gap-2 rounded-comp-sm px-4 text-sm font-medium transition",
    variante === "primario"
      ? "bg-primario text-white hover:bg-primario-fuerte"
      : "border border-linea bg-superficie text-texto hover:border-linea-fuerte hover:bg-superficie-sec",
  );
}
