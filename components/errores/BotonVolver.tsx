"use client";

import { ArrowLeft } from "lucide-react";
import { claseBoton } from "@/components/errores/PantallaError";

export function BotonVolver() {
  return (
    <button type="button" onClick={() => window.history.back()} className={claseBoton("secundario")}>
      <ArrowLeft size={16} />
      Volver atrás
    </button>
  );
}
