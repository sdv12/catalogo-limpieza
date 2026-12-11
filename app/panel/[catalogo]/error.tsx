"use client";

import { usePathname } from "next/navigation";
import { ErrorInesperado } from "@/components/errores/ErrorInesperado";

/** Error dentro de una tienda/sucursal: se mantiene el menú lateral. */
export default function ErrorCatalogo({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const slug = usePathname().split("/")[2] ?? "";
  return <ErrorInesperado error={error} reset={reset} modo="panel" inicio={`/panel/${slug}`} />;
}
