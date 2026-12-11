import { z } from "zod";
import { CATEGORIAS_GASTO, MEDIOS_PAGO_GASTO } from "@/lib/finanzas/constantes";

const optStr = (max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : String(v).trim()), z.string().max(max).nullable());

export const gastoSchema = z.object({
  /** null = general de la empresa */
  catalogId: z.string().uuid().nullable(),
  category: z.enum(CATEGORIAS_GASTO, { message: "Elegí una categoría" }),
  description: z.string().trim().min(2, "Escribí una descripción").max(200),
  amount: z.number({ message: "Ingresá el importe" }).positive("El importe tiene que ser mayor a 0").max(9_999_999_999),
  expenseDate: z.string().date("Fecha inválida"),
  paymentMethod: z.preprocess((v) => (v === "" || v == null ? null : v), z.enum(MEDIOS_PAGO_GASTO).nullable()),
  supplierName: optStr(120),
  receiptRef: optStr(60),
  isRecurring: z.boolean(),
});

export type GastoInput = z.infer<typeof gastoSchema>;
