"use client";

import { ErrorInesperado } from "@/components/errores/ErrorInesperado";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorInesperado error={error} reset={reset} />;
}
