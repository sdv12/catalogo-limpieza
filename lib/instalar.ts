import { useSyncExternalStore } from "react";

/*
 * Instalación como app. Chrome/Edge (Android y PC) avisan que la página se
 * puede instalar con el evento «beforeinstallprompt»: lo guardamos (puede
 * llegar antes de abrir la pantalla «Instalar app») para ofrecer un botón.
 * En iPhone no existe: se instala a mano desde Safari (Compartir → Agregar a inicio).
 */

interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let pendiente: EventoInstalar | null = null;
let instalada = false;
let escuchando = false;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export function escucharInstalacion() {
  if (escuchando) return;
  escuchando = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pendiente = e as EventoInstalar;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    instalada = true;
    pendiente = null;
    avisar();
  });
}

/** cargando · instalada (ya se usa como app) · lista (hay botón) · ios (a mano en Safari) · manual (menú del navegador) */
export type EstadoInstalacion = "cargando" | "instalada" | "lista" | "ios" | "manual";

function esIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function estado(): EstadoInstalacion {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone || instalada) return "instalada";
  if (pendiente) return "lista";
  return esIos() ? "ios" : "manual";
}

export function useInstalacion(): EstadoInstalacion {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    estado,
    () => "cargando",
  );
}

/** Abre el cartel de instalación de Chrome/Edge. Devuelve true si la instaló. */
export async function instalarAhora(): Promise<boolean> {
  if (!pendiente) return false;
  const e = pendiente;
  await e.prompt();
  const { outcome } = await e.userChoice;
  pendiente = null;
  avisar();
  return outcome === "accepted";
}

/** Para mostrar primero las instrucciones que corresponden. */
export function dispositivo(): "ios" | "android" | "pc" {
  if (typeof navigator === "undefined") return "pc";
  if (esIos()) return "ios";
  if (/Android/.test(navigator.userAgent)) return "android";
  return "pc";
}
