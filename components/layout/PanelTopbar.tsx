import { LogoutButton } from "@/components/layout/LogoutButton";
import { BotonInstalar } from "@/components/app/BotonInstalar";

function inicialesPersona(nombre: string) {
  const p = nombre.replace(/\(.*\)/, "").trim().split(/[\s@.]+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Barra superior de las pantallas fuera de un catálogo (inicio, sucursales, administración). */
export function PanelTopbar({ usuario }: { usuario: string }) {
  return (
    <header className="border-b border-linea/70 bg-superficie/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-4xl items-center px-4 sm:px-6">
        <span className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/iconos/icono-192.png" alt="" className="size-8 rounded-[0.55rem]" />
          <span className="text-sm font-semibold tracking-tight text-texto">Panel de gestión</span>
        </span>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-2 sm:flex">
            <span className="flex size-8 items-center justify-center rounded-full bg-superficie-sec text-xs font-medium text-texto-sec">
              {inicialesPersona(usuario)}
            </span>
            <span className="text-sm text-texto-sec">{usuario}</span>
          </span>
          <span className="mx-1 hidden h-5 w-px bg-linea sm:block" />
          <BotonInstalar variante="barra" />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
