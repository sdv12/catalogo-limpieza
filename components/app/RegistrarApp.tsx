"use client";

import { useEffect } from "react";
import { escucharInstalacion } from "@/lib/instalar";

/** Registra el service worker (para instalar el panel como app) y escucha la instalación. */
export function RegistrarApp() {
  useEffect(() => {
    escucharInstalacion();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
