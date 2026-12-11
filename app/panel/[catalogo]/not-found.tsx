import { NoEncontrado } from "@/components/errores/NoEncontrado";

/** 404 dentro de una tienda/sucursal (cuando Next lo muestra con el menú lateral). */
export default function NotFoundCatalogo() {
  return <NoEncontrado modo="panel" />;
}
