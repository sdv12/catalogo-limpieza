"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  CircleCheck,
  Download,
  EllipsisVertical,
  Link2,
  Monitor,
  Share,
  Smartphone,
  SquarePlus,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { dispositivo, instalarAhora, useInstalacion } from "@/lib/instalar";

/*
 * Cómo dejar el panel como una app: en el celular (Android / iPhone) y en la
 * PC (Chrome / Edge). Donde el navegador lo permite hay un botón que lo hace
 * directo; si no, el paso a paso.
 */

type Opcion = "android" | "ios" | "pc";

/** Un botón o menú dibujado como en el dispositivo, para que se reconozca. */
function B({ children }: { children: React.ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-linea-fuerte bg-superficie px-1.5 py-0.5 text-[13px] font-medium text-texto">
      {children}
    </span>
  );
}

function Pasos({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-3.5">
      {items.map((x, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-texto-sec">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primario-suave text-sm font-semibold text-primario-fuerte">
            {i + 1}
          </span>
          <span className="pt-0.5">{x}</span>
        </li>
      ))}
    </ol>
  );
}

const LISTO = <>Listo: aparece el ícono de la gota, «Panel». Tocalo y se abre directo, como cualquier app.</>;

const PASOS: Record<Opcion, React.ReactNode[]> = {
  android: [
    <>Abrí el panel en <strong className="text-texto">Chrome</strong>, en el celular.</>,
    <>Tocá los <B><EllipsisVertical size={14} /> tres puntitos</B> arriba a la derecha.</>,
    <>Tocá <B>Instalar app</B> o <B>Agregar a la pantalla principal</B> (según el celular dice una u otra).</>,
    <>Confirmá con <B>Instalar</B>.</>,
    LISTO,
  ],
  ios: [
    <>
      Abrí el panel en <strong className="text-texto">Safari</strong> (la brújula azul). Desde otra app, como
      WhatsApp, no se puede: copiá el link y pegalo en Safari.
    </>,
    <>Tocá <B><Share size={14} /> Compartir</B> (el cuadrado con la flecha hacia arriba). Está abajo; en el iPad, arriba.</>,
    <>Deslizá hacia abajo y tocá <B><SquarePlus size={14} /> Agregar a inicio</B>.</>,
    <>Arriba a la derecha tocá <B>Agregar</B>.</>,
    LISTO,
  ],
  pc: [
    <>Abrí el panel en <strong className="text-texto">Chrome</strong> o <strong className="text-texto">Edge</strong>.</>,
    <>
      A la derecha de la barra de direcciones tocá el ícono <B><Download size={14} /></B> (o <B><Monitor size={14} /></B>).
      Si no aparece, abrí el menú <B><EllipsisVertical size={14} /></B> → <B>Transmitir, guardar y compartir</B> →{" "}
      <B>Instalar página como app</B>.
    </>,
    <>Confirmá con <B>Instalar</B>.</>,
    <>Listo: el panel se abre en su propia ventana y queda en el menú Inicio / escritorio, como un programa más.</>,
  ],
};

const OPCIONES: { id: Opcion; nombre: string; Icono: typeof Smartphone }[] = [
  { id: "android", nombre: "Android", Icono: Smartphone },
  { id: "ios", nombre: "iPhone / iPad", Icono: Smartphone },
  { id: "pc", nombre: "Computadora", Icono: Monitor },
];

function useOrigen(): string {
  return useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
}

export function InstalarApp() {
  const estado = useInstalacion();
  const origen = useOrigen();
  const [elegido, setElegido] = useState<Opcion | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [resultado, setResultado] = useState<"si" | "no" | null>(null);
  const propio = useSyncExternalStore(() => () => {}, dispositivo, () => "pc" as const);
  const ver: Opcion = elegido ?? propio;
  const link = `${origen}/panel`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sin permiso para copiar: el link queda a la vista */
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-5 rounded-comp border border-linea bg-superficie p-5 sm:flex-row sm:items-center sm:p-6">
        <Image
          src="/iconos/icono-192.png"
          alt=""
          width={72}
          height={72}
          className="size-[72px] shrink-0 rounded-[1.1rem] shadow-[0_10px_24px_-12px_rgba(13,148,136,0.6)]"
        />
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-texto">El panel como una app</h1>
          <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-texto-sec">
            Instalalo en el celular o en la computadora y abrilo con un toque, en su propia ventana,
            sin buscar el link. No hace falta ir a la tienda de apps ni ocupa lugar.
          </p>
        </div>
      </div>

      {estado === "instalada" && (
        <p className="flex items-center gap-3 rounded-comp border border-exito/30 bg-exito-suave p-5 font-medium text-exito">
          <CircleCheck size={22} className="shrink-0" />
          Ya lo estás usando como app. ¡Listo!
        </p>
      )}

      {estado === "lista" && (
        <div className="rounded-comp border border-primario/30 bg-primario-suave/40 p-5 sm:p-6">
          <p className="font-semibold text-texto">Este dispositivo lo puede instalar ahora mismo</p>
          <button
            type="button"
            onClick={async () => setResultado((await instalarAhora()) ? "si" : "no")}
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-comp-sm bg-primario px-5 text-[15px] font-semibold text-white transition hover:bg-primario-fuerte"
          >
            <Download size={18} />
            Instalar app
          </button>
          {resultado === "si" && (
            <p className="mt-3 text-sm font-medium text-exito">¡Instalada! Buscá el ícono «Panel».</p>
          )}
          {resultado === "no" && (
            <p className="mt-3 text-sm text-texto-sec">No se instaló. Podés volver a intentarlo o seguir los pasos de abajo.</p>
          )}
        </div>
      )}

      {estado !== "instalada" && (
        <section className="rounded-comp border border-linea bg-superficie p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-texto">Paso a paso</h2>
          <div role="tablist" aria-label="Dispositivo" className="mt-4 grid grid-cols-3 gap-1 rounded-comp-sm bg-superficie-sec p-1">
            {OPCIONES.map(({ id, nombre, Icono }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={ver === id}
                onClick={() => setElegido(id)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center rounded-[0.35rem] px-2 py-1.5 text-sm font-medium leading-tight transition sm:flex-row sm:gap-1.5",
                  ver === id ? "bg-superficie text-texto shadow-sm" : "text-texto-sec hover:text-texto",
                )}
              >
                <Icono size={15} className="hidden sm:block" />
                {nombre}
                {propio === id && <span className="text-[11px] font-normal text-primario sm:ml-1">(el tuyo)</span>}
              </button>
            ))}
          </div>
          <div className="mt-5">
            <Pasos items={PASOS[ver]} />
          </div>
        </section>
      )}

      <section className="rounded-comp border border-linea bg-superficie p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-texto">
          <Smartphone size={18} className="text-primario" />
          ¿Lo querés en el celular y estás en la computadora?
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-texto-sec">
          Mandate este link por WhatsApp, abrilo desde el celular y seguí los pasos de arriba.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <code className="flex min-h-11 flex-1 items-center overflow-x-auto rounded-comp-sm border border-linea bg-fondo px-3 text-sm text-texto">
            {link}
          </code>
          <button
            type="button"
            onClick={copiar}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-comp-sm border border-linea bg-superficie px-4 text-sm font-medium text-texto transition hover:border-linea-fuerte hover:bg-superficie-sec"
          >
            <Link2 size={16} />
            {copiado ? "¡Copiado!" : "Copiar link"}
          </button>
        </div>
      </section>
    </div>
  );
}
