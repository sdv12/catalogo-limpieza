/** Constantes de Estadísticas y gastos — seguras para cliente y servidor. */

export const CATEGORIAS_GASTO = [
  "sueldos",
  "alquiler",
  "servicios",
  "impuestos",
  "mercaderia",
  "fletes",
  "publicidad",
  "mantenimiento",
  "honorarios",
  "comisiones",
  "insumos",
  "otros",
] as const;
export type CategoriaGasto = (typeof CATEGORIAS_GASTO)[number];

export const ETIQUETA_CATEGORIA_GASTO: Record<CategoriaGasto, string> = {
  sueldos: "Sueldos y cargas sociales",
  alquiler: "Alquiler",
  servicios: "Servicios (luz, agua, gas, internet)",
  impuestos: "Impuestos y tasas",
  mercaderia: "Compra de mercadería",
  fletes: "Fletes y logística",
  publicidad: "Publicidad y marketing",
  mantenimiento: "Mantenimiento y reparaciones",
  honorarios: "Honorarios (contador, abogado)",
  comisiones: "Comisiones bancarias y de cobro",
  insumos: "Insumos y librería",
  otros: "Otros",
};

/** Etiqueta corta para gráficos y tablas angostas. */
export const ETIQUETA_CORTA_CATEGORIA: Record<CategoriaGasto, string> = {
  sueldos: "Sueldos",
  alquiler: "Alquiler",
  servicios: "Servicios",
  impuestos: "Impuestos",
  mercaderia: "Mercadería",
  fletes: "Fletes",
  publicidad: "Publicidad",
  mantenimiento: "Mantenimiento",
  honorarios: "Honorarios",
  comisiones: "Comisiones",
  insumos: "Insumos",
  otros: "Otros",
};

export const MEDIOS_PAGO_GASTO = [
  "efectivo",
  "transferencia",
  "tarjeta",
  "debito_automatico",
  "cheque",
  "otro",
] as const;
export type MedioPagoGasto = (typeof MEDIOS_PAGO_GASTO)[number];

export const ETIQUETA_MEDIO_PAGO_GASTO: Record<MedioPagoGasto, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
  debito_automatico: "Débito automático",
  cheque: "Cheque",
  otro: "Otro",
};

/** "general" = gasto de la empresa, no de una tienda/sucursal. */
export const AMBITO_GENERAL = "general";
