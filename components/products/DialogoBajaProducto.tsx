"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input, Label, FieldError } from "@/components/ui/Field";
import { bajaPideContrasena, eliminarProducto } from "@/app/panel/[catalogo]/productos/actions";

/**
 * Confirmar la baja de un producto. Quien entró con email y contraseña la
 * tiene que escribir; quien entró con Google, no.
 */
export function DialogoBajaProducto({
  onCerrar,
  slug,
  producto,
  onHecho,
}: {
  onCerrar: () => void;
  slug: string;
  producto: { id: string; name: string };
  onHecho: (r: { ok: boolean; message: string }) => void;
}) {
  const [pide, setPide] = useState<boolean | null>(null);
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  // Se monta al abrir (el estado arranca limpio cada vez).
  useEffect(() => {
    let vigente = true;
    bajaPideContrasena(slug).then((v) => vigente && setPide(v), () => vigente && setPide(true));
    return () => {
      vigente = false;
    };
  }, [slug]);

  async function confirmar(e?: FormEvent) {
    e?.preventDefault();
    if (pide && !contrasena) {
      setError("Escribí tu contraseña");
      return;
    }
    setCargando(true);
    setError(null);
    const r = await eliminarProducto(slug, producto.id, pide ? contrasena : undefined);
    setCargando(false);
    if (!r.ok && (r.data as { requiereContrasena?: boolean } | undefined)?.requiereContrasena) {
      setPide(true);
      setContrasena("");
      setError(r.message);
      return;
    }
    onHecho(r);
    if (r.ok) onCerrar();
  }

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Dar de baja el producto" ancho="sm">
      <form onSubmit={confirmar}>
        <p className="text-sm text-texto-sec">
          ¿Dar de baja <strong>{producto.name}</strong>? Se oculta del catálogo pero queda en el historial y
          podés reactivarlo.
        </p>
        {pide && (
          <div className="mt-4">
            <Label htmlFor={`clave-${producto.id}`} requerido>
              <span className="inline-flex items-center gap-1.5">
                <Lock size={13} /> Tu contraseña
              </span>
            </Label>
            <Input
              id={`clave-${producto.id}`}
              type="password"
              autoComplete="current-password"
              autoFocus
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
            />
            <p className="mt-1 text-xs text-texto-tenue">Por seguridad, para dar de baja hay que confirmar quién sos.</p>
          </div>
        )}
        <FieldError>{error}</FieldError>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variante="secundario" onClick={onCerrar} disabled={cargando}>
            Cancelar
          </Button>
          <Button type="submit" variante="peligro" disabled={cargando || pide === null}>
            {cargando ? "Un momento…" : "Dar de baja"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
