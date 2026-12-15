"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { UMBRAL_LENTITUD_MS } from "@/lib/sistema";

/**
 * Vigila cada pedido del panel al servidor (navegación, guardados, búsquedas).
 * Si uno tarda más de 5 s: avisa en pantalla y lo registra para los
 * administradores generales. No mide subidas/descargas de archivos, que
 * dependen de la conexión de cada uno.
 */
const EXCLUIDOS = ["/api/alertas", "/storage/v1/object", "/api/finanzas/excel", "/api/plantilla-importacion"];

export function VigiaCarga() {
  useEffect(() => {
    const original = window.fetch;
    let ultimoAviso = 0;

    const avisar = () => {
      if (Date.now() - ultimoAviso < 60_000) return;
      ultimoAviso = Date.now();
      toast.warning("Está tardando más de lo normal", {
        description:
          "Puede haber mucha carga en el sistema o una conexión lenta. Esperá unos segundos sin volver a tocar el botón.",
        duration: 10_000,
      });
    };
    const registrar = (ms: number) => {
      const datos = JSON.stringify({ path: location.pathname, ms: Math.round(ms) });
      if (!navigator.sendBeacon?.("/api/alertas", datos)) {
        original("/api/alertas", { method: "POST", body: datos, keepalive: true }).catch(() => {});
      }
    };

    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const destino = args[0];
      const url = typeof destino === "string" ? destino : destino instanceof URL ? destino.href : destino.url;
      // Las precargas de links van en segundo plano: nadie está esperando.
      const cabeceras = new Headers(args[1]?.headers ?? (destino instanceof Request ? destino.headers : undefined));
      if (EXCLUIDOS.some((e) => url.includes(e)) || cabeceras.has("next-router-prefetch")) return original(...args);
      const inicio = performance.now();
      const reloj = setTimeout(avisar, UMBRAL_LENTITUD_MS);
      try {
        return await original(...args);
      } finally {
        clearTimeout(reloj);
        const ms = performance.now() - inicio;
        if (ms >= UMBRAL_LENTITUD_MS) registrar(ms);
      }
    };

    // La primera carga de la página no pasa por fetch.
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav && nav.responseEnd >= UMBRAL_LENTITUD_MS) {
      avisar();
      registrar(nav.responseEnd);
    }

    return () => {
      window.fetch = original;
    };
  }, []);

  return null;
}
