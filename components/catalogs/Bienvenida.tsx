/** Encabezado cálido del inicio: fecha de hoy y saludo con el nombre. */
export function Bienvenida({ nombre, bajada }: { nombre: string | null; bajada: string }) {
  const hoy = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Argentina/Cordoba",
  }).format(new Date());
  const fecha = hoy.charAt(0).toUpperCase() + hoy.slice(1);
  const primerNombre = nombre?.replace(/\(.*\)/, "").trim().split(/\s+/)[0];
  return (
    <div>
      <p className="text-sm text-texto-tenue">{fecha}</p>
      <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-texto">
        {primerNombre ? `Hola, ${primerNombre}` : "Hola"}
      </h1>
      <p className="mt-1.5 text-[15px] text-texto-sec">{bajada}</p>
    </div>
  );
}

export function TituloSeccion({ children, extra }: { children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-texto-tenue">{children}</h2>
      {extra}
    </div>
  );
}
