"use client";

import "./globals.css";
import { ErrorInesperado } from "@/components/errores/ErrorInesperado";

/** Si falla hasta el layout raíz: la página tiene que traer su propio <html>. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="flex min-h-screen flex-col bg-fondo font-sans text-texto antialiased">
        <ErrorInesperado error={error} reset={reset} />
      </body>
    </html>
  );
}
