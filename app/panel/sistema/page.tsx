import Link from "next/link";
import { ChevronLeft, Database, Gauge, Timer } from "lucide-react";
import { exigirSuperadmin } from "@/lib/dal";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { Footer } from "@/components/layout/Footer";
import { Card, CardBody } from "@/components/ui/Card";
import { AvisosSistema } from "@/components/sistema/AvisosSistema";
import { cargarEstadoSistema } from "@/lib/sistema-data";
import { advertencias, formatoBytes, medidores, type Nivel } from "@/lib/sistema";

export const metadata = { title: "Estado del sistema" };

const COLOR: Record<Nivel, string> = { ok: "bg-exito", alerta: "bg-alerta", critico: "bg-error" };
const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Cordoba" }).format(new Date(iso));

export default async function SistemaPage() {
  const perfil = await exigirSuperadmin();
  const estado = await cargarEstadoSistema();

  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <Link href="/panel" className="mb-5 inline-flex items-center gap-1 text-sm text-texto-tenue transition hover:text-texto">
          <ChevronLeft size={16} />
          Inicio
        </Link>
        <h1 className="text-[28px] font-semibold tracking-tight text-texto">Estado del sistema</h1>
        <p className="mb-6 mt-1.5 text-[15px] text-texto-sec">
          Cuánto se usa de la base y de los archivos, cuánta gente hay conectada y cuándo alguien tuvo que esperar más de 5 segundos.
        </p>

        {!estado ? (
          <Card><CardBody><p className="text-sm text-texto-sec">No se pudo leer el estado ahora. Probá de nuevo en un rato.</p></CardBody></Card>
        ) : (
          <div className="space-y-6">
            {advertencias(estado).length > 0 ? (
              <AvisosSistema avisos={advertencias(estado)} />
            ) : (
              <p className="rounded-comp border border-exito/30 bg-exito-suave p-4 text-sm text-exito">Todo en orden: lejos de los límites y sin esperas largas en las últimas 24 h.</p>
            )}

            <Card>
              <CardBody>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-texto"><Gauge size={16} className="text-primario" /> Uso y límites</h2>
                <ul className="mt-4 space-y-4">
                  {medidores(estado).map((m) => (
                    <li key={m.clave}>
                      <div className="flex justify-between text-sm">
                        <span className="text-texto">{m.titulo}</span>
                        <span className="tabular-nums text-texto-sec">{m.texto} · {m.porcentaje} %</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-superficie-sec">
                        <div className={`h-full rounded-full ${COLOR[m.nivel]}`} style={{ width: `${Math.max(1, m.porcentaje)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-texto-tenue">
                  Aviso al 70 % y alerta al 90 % (conexiones: 80 % y 95 %). Los límites son los del plan de Supabase y se ajustan en el servidor.
                </p>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-texto"><Timer size={16} className="text-primario" /> Esperas de más de 5 segundos</h2>
                <p className="mt-1 text-xs text-texto-sec">
                  Últimas 24 h: {estado.alertas_24h} · últimos 7 días: {estado.alertas_7d}
                </p>
                {estado.ultimas_alertas.length === 0 ? (
                  <p className="mt-3 text-sm text-texto-tenue">Nadie tuvo que esperar más de 5 segundos.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-linea text-sm">
                    {estado.ultimas_alertas.map((a, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
                        <span className="tabular-nums text-texto-tenue">{fecha(a.created_at)}</span>
                        <code className="min-w-0 flex-1 truncate text-xs text-texto">{a.path}</code>
                        <span className="tabular-nums font-medium text-alerta">{(a.duration_ms / 1000).toFixed(1).replace(".", ",")} s</span>
                        <span className="w-full truncate text-xs text-texto-tenue sm:w-auto">{a.email ?? "—"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-texto"><Database size={16} className="text-primario" /> Lo que más ocupa</h2>
                <ul className="mt-3 divide-y divide-linea text-sm">
                  {estado.tablas.map((t) => (
                    <li key={t.nombre} className="flex justify-between py-1.5">
                      <code className="text-xs text-texto">{t.nombre}</code>
                      <span className="tabular-nums text-texto-sec">
                        {formatoBytes(t.bytes)}{t.filas > 0 ? ` · ${t.filas.toLocaleString("es-AR")} filas` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
