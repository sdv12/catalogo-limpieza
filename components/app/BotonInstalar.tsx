"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { instalarAhora, useInstalacion } from "@/lib/instalar";

/**
 * Accesos a «Instalar app». Si el navegador permite instalar directo, el clic
 * abre su cartel; si no, lleva al paso a paso. Se ocultan si ya está instalada.
 */
export function BotonInstalar({ variante }: { variante: "barra" | "menu" }) {
  const estado = useInstalacion();
  const router = useRouter();
  if (estado === "cargando" || estado === "instalada") return null;

  const accion = async () => {
    if (estado === "lista") {
      if (await instalarAhora()) return;
    }
    router.push("/panel/instalar");
  };

  if (variante === "barra") {
    return (
      <button
        type="button"
        onClick={accion}
        className="flex items-center gap-1.5 rounded-comp-sm px-2 py-1.5 text-sm text-texto-sec transition hover:bg-superficie-sec hover:text-texto"
        title="Instalar el panel como app"
      >
        <Download size={16} />
        <span className="hidden sm:inline">Instalar app</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={accion}
      className="flex w-full items-center gap-2 rounded-comp-sm px-3 py-2 text-left text-sm text-texto-sec hover:bg-superficie-sec hover:text-texto"
    >
      <Download size={16} />
      Instalar como app
    </button>
  );
}

const CLAVE_OCULTO = "panel:aviso-instalar-oculto";
const oyentes = new Set<() => void>();
const leerOculto = () => {
  try {
    return window.localStorage.getItem(CLAVE_OCULTO) === "1";
  } catch {
    return false;
  }
};

/** Aviso en el inicio para instalar el panel como app (se puede ocultar). */
export function AvisoInstalar() {
  const estado = useInstalacion();
  const oculto = useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    leerOculto,
    () => true,
  );
  const [instalando, setInstalando] = useState(false);
  if (oculto || estado === "cargando" || estado === "instalada") return null;

  const ocultar = () => {
    try {
      window.localStorage.setItem(CLAVE_OCULTO, "1");
    } catch {
      /* sin almacenamiento */
    }
    oyentes.forEach((f) => f());
  };

  return (
    <div className="relative flex flex-col gap-4 rounded-comp border border-linea bg-superficie p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row sm:items-center sm:pr-12">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/iconos/icono-192.png" alt="" className="size-12 shrink-0 rounded-[0.8rem]" />
      <div className="min-w-0 flex-1 pr-6">
        <p className="text-[17px] font-semibold tracking-tight text-texto">Usalo como una app</p>
        <p className="mt-0.5 text-sm text-texto-sec">
          Instalá el panel en el celular o en la computadora y abrilo con un toque, en su propia ventana.
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {estado === "lista" ? (
          <button
            type="button"
            disabled={instalando}
            onClick={async () => {
              setInstalando(true);
              await instalarAhora();
              setInstalando(false);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-comp-sm bg-primario px-4 text-sm font-semibold text-white transition hover:bg-primario-fuerte"
          >
            <Download size={16} />
            Instalar
          </button>
        ) : (
          <Link
            href="/panel/instalar"
            className="inline-flex h-10 items-center gap-2 rounded-comp-sm bg-primario px-4 text-sm font-semibold text-white transition hover:bg-primario-fuerte"
          >
            <Download size={16} />
            Cómo instalarla
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={ocultar}
        className="absolute right-2 top-2 rounded-comp-sm p-1.5 text-texto-tenue hover:bg-superficie-sec hover:text-texto"
        aria-label="Ocultar aviso"
        title="No mostrar más"
      >
        <X size={15} />
      </button>
    </div>
  );
}
