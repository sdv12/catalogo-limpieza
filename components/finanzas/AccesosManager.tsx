"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select, FieldHint } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notificar } from "@/lib/ui";
import { agregarAcceso, quitarAcceso } from "@/app/panel/finanzas/actions";

export type AccesoFila = { userId: string; nombre: string; email: string | null; rol: "dueno" | "invitado"; esYo: boolean };

export function AccesosManager({ accesos, superadmin }: { accesos: AccesoFila[]; superadmin: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<"dueno" | "invitado">("invitado");
  const [aQuitar, setAQuitar] = useState<AccesoFila | null>(null);
  const [ocupado, setOcupado] = useState(false);

  return (
    <div className="space-y-5">
      <section className="rounded-comp border border-linea bg-superficie p-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-texto">Dar acceso</h2>
        <p className="mt-1 text-sm text-texto-sec">
          La persona tiene que existir como usuario del panel. Va a ver todos los gastos, sueldos y resultados de la
          empresa: dáselo solo a quien corresponda.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contador@…" />
          </div>
          {superadmin && (
            <div className="sm:w-44">
              <Label>Como</Label>
              <Select value={rol} onChange={(e) => setRol(e.target.value as "dueno" | "invitado")}>
                <option value="invitado">Invitado</option>
                <option value="dueno">Dueño</option>
              </Select>
            </div>
          )}
          <Button
            disabled={ocupado || !email.trim()}
            onClick={async () => {
              setOcupado(true);
              const r = await agregarAcceso(email, superadmin ? rol : "invitado");
              setOcupado(false);
              if (notificar(r)) {
                setEmail("");
                router.refresh();
              }
            }}
          >
            <UserPlus size={16} />
            Dar acceso
          </Button>
        </div>
        <FieldHint>
          {superadmin
            ? "Un dueño puede, a su vez, dar y quitar acceso a invitados. Los dueños solo los designa el administrador general."
            : "Las personas que agregues entran como invitados: ven todo y pueden cargar gastos, pero no dar accesos."}
        </FieldHint>
      </section>

      <section className="rounded-comp border border-linea bg-superficie p-5">
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-texto">Quiénes tienen acceso</h2>
        <ul className="divide-y divide-linea">
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="flex-1 text-texto">Administrador general del sistema</span>
            <Badge tono="neutro">Siempre</Badge>
          </li>
          {accesos.map((a) => (
            <li key={a.userId} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-texto">
                  {a.nombre}
                  {a.esYo && <span className="ml-1.5 text-xs text-texto-tenue">(vos)</span>}
                </p>
                {a.email && <p className="text-xs text-texto-tenue">{a.email}</p>}
              </div>
              {a.rol === "dueno" ? (
                <Badge tono="primario">
                  <Crown size={12} className="mr-1 inline" />
                  Dueño
                </Badge>
              ) : (
                <Badge tono="neutro">Invitado</Badge>
              )}
              {!a.esYo && (a.rol === "invitado" || superadmin) && (
                <button
                  type="button"
                  onClick={() => setAQuitar(a)}
                  className="rounded-comp-sm p-1 text-texto-sec hover:bg-error-suave hover:text-error"
                  aria-label={`Quitar acceso a ${a.nombre}`}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        abierto={!!aQuitar}
        onCerrar={() => setAQuitar(null)}
        titulo="Quitar acceso"
        mensaje={`${aQuitar?.nombre ?? ""} deja de ver Estadísticas y gastos en el acto. Queda registrado en el historial.`}
        textoConfirmar="Quitar"
        peligro
        onConfirmar={async () => {
          const a = aQuitar;
          setAQuitar(null);
          if (a && notificar(await quitarAcceso(a.userId))) router.refresh();
        }}
      />
    </div>
  );
}
