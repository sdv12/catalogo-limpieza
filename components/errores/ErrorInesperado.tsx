"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { RefreshCw, WifiOff, Wrench, Home } from "lucide-react";
import { PantallaError, claseBoton } from "@/components/errores/PantallaError";

const suscribir = (f: () => void) => {
  window.addEventListener("online", f);
  window.addEventListener("offline", f);
  return () => {
    window.removeEventListener("online", f);
    window.removeEventListener("offline", f);
  };
};

/** Error inesperado (500) o sin conexión. Lo usan los error.tsx. */
export function ErrorInesperado({
  error,
  reset,
  inicio = "/panel",
  modo = "pagina",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  inicio?: string;
  modo?: "pagina" | "panel";
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const online = useSyncExternalStore(suscribir, () => navigator.onLine, () => true);

  if (!online) {
    return (
      <PantallaError
        modo={modo}
        codigo="···"
        icono={<WifiOff size={24} />}
        titulo="Parece que no hay conexión"
        acciones={
          <button type="button" onClick={reset} className={claseBoton()}>
            <RefreshCw size={16} />
            Reintentar
          </button>
        }
      >
        <p>Perdón, no pudimos cargar esta pantalla porque se cortó internet.</p>
        <p>Revisá la conexión y volvé a intentar: no se perdió nada de lo que ya estaba guardado.</p>
      </PantallaError>
    );
  }

  return (
    <PantallaError
      modo={modo}
      codigo="500"
      icono={<Wrench size={24} />}
      titulo="Perdón, algo salió mal"
      acciones={
        <>
          <button type="button" onClick={reset} className={claseBoton()}>
            <RefreshCw size={16} />
            Reintentar
          </button>
          <Link href={inicio} className={claseBoton("secundario")}>
            <Home size={16} />
            {modo === "panel" ? "Ir al inicio de este panel" : "Ir al inicio"}
          </Link>
        </>
      }
      pie={
        error.digest ? (
          <>
            Si vuelve a pasar, avisanos con este código:{" "}
            <code className="rounded bg-superficie-sec px-1.5 py-0.5 font-mono text-texto-sec">{error.digest}</code>
          </>
        ) : null
      }
    >
      <p>Tuvimos un problema al cargar esta pantalla. No es nada que hayas hecho vos.</p>
      <p>Ya estamos trabajando para solucionarlo. Probá de nuevo en unos segundos.</p>
    </PantallaError>
  );
}
