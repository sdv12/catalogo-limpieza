/** Datos inventados del modo demo. Se regeneran con "Reiniciar datos". */

type Fila = Record<string, unknown>;
export type Tablas = Record<string, Fila[]>;

/** UUID válido y legible: prefijo de 8 hex + número. */
const uid = (pref: string, n: number) =>
  `${pref.padStart(8, "0")}-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

export const USUARIOS_DEMO = [
  { id: uid("a", 1), email: "sergio@demo.local", full_name: "Sergio (administrador general)", is_superadmin: true },
  { id: uid("a", 2), email: "matias@demo.local", full_name: "Matías (administrador)", is_superadmin: false },
  { id: uid("a", 3), email: "lucia@demo.local", full_name: "Lucía (empleada sin permisos)", is_superadmin: false },
  { id: uid("a", 4), email: "pedro@demo.local", full_name: "Pedro (encargado con permisos)", is_superadmin: false },
  { id: uid("a", 5), email: "sofia@demo.local", full_name: "Sofía (solo lectura)", is_superadmin: false },
] as const;

const [SERGIO, MATIAS, LUCIA, PEDRO, SOFIA] = USUARIOS_DEMO.map((u) => u.id);

const CATALOGOS = [
  { id: uid("c", 1), slug: "aura", name: "Aura", kind: "ecommerce" },
  { id: uid("c", 2), slug: "aromas", name: "Aromas Córdoba", kind: "ecommerce" },
  { id: uid("c", 3), slug: "sucursal-centro", name: "Sucursal Centro", kind: "sucursal" },
  { id: uid("c", 4), slug: "sucursal-norte", name: "Sucursal Norte", kind: "sucursal" },
];

const NIVELES = [
  ["Minorista", "minorista", 2.5],
  ["Mayorista 1", "mayorista_1", 1.9],
  ["Mayorista 2", "mayorista_2", 1.85],
  ["Mayorista 3", "mayorista_3", 1.77],
  ["Revendedor", "revendedor", 1.68],
  ["Supermercado", "supermercado", 1.64],
] as const;

const CATEGORIAS = ["Lavandinas", "Detergentes", "Pisos", "Ropa", "Higiene"];

// [nombre, marca, categoría, [presentación, sku, tamaño, unidad, costo, stock, mínimo][]]
const PRODUCTOS: [string, string, number, [string, string, number, string, number, number, number][]][] = [
  ["Lavandina Concentrada", "Clorex", 0, [
    ["1 L", "LAV-1L", 1, "l", 900, 120, 20],
    ["Bidón 5 L", "LAV-5L", 5, "l", 3800, 18, 5],
  ]],
  ["Detergente Limón", "Brillo", 1, [
    ["750 ml", "DET-750", 750, "ml", 1150, 60, 12],
    ["Bidón 5 L", "DET-5L", 5, "l", 6200, 3, 4],
  ]],
  ["Desengrasante Cocina", "Brillo", 1, [["500 ml", "DES-500", 500, "ml", 1900, 25, 6]]],
  ["Limpiador de Pisos Lavanda", "Aromas", 2, [
    ["900 ml", "PIS-900", 900, "ml", 1300, 80, 10],
    ["Bidón 5 L", "PIS-5L", 5, "l", 5400, 2, 3],
  ]],
  ["Suavizante para Ropa", "Suave", 3, [["1 L", "SUA-1L", 1, "l", 1600, 40, 8]]],
  ["Jabón Líquido para Ropa", "Suave", 3, [["3 L", "JAB-3L", 3, "l", 4900, 0, 4]]],
  ["Alcohol en Gel", "Pura", 4, [["250 ml", "ALC-250", 250, "ml", 950, 150, 20]]],
];

const ahora = () => new Date().toISOString();
const diasDesdeHoy = (d: number) => {
  const f = new Date();
  f.setDate(f.getDate() + d);
  return f.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Cordoba" });
};
const haceHoras = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export function datosIniciales(): Tablas {
  const t: Tablas = {
    profiles: [], catalogs: [], catalog_members: [], categories: [], price_tiers: [],
    products: [], product_categories: [], product_variants: [], variant_prices: [],
    product_images: [], stock_movements: [], audit_log: [], customers: [], suppliers: [],
    product_suppliers: [], promotions: [], customer_transactions: [], debt_notifications: [],
    customer_prices: [], orders: [], order_items: [], channel_keys: [], cash_sessions: [],
    receipts: [], receipt_lines: [], cash_movements: [], import_batches: [],
    expenses: [], finance_access: [], finance_log: [], system_alerts: [],
  };

  for (const u of USUARIOS_DEMO) {
    t.profiles.push({ ...u, is_active: true, created_at: ahora(), updated_at: ahora() });
  }

  let n = 0;
  const id = (p: string) => uid(p, ++n);

  for (const c of CATALOGOS) {
    t.catalogs.push({
      ...c, logo_path: null, is_active: true, attributes: {}, created_at: ahora(),
      updated_at: ahora(), created_by: SERGIO,
    });

    // Equipo: Matías admin en todo; el resto según el lugar.
    const miembros: [string, string, string[]][] = [[MATIAS, "admin", []]];
    if (c.slug === "aromas") {
      miembros.push([LUCIA, "empleado", []]);
      miembros.push([PEDRO, "empleado", ["precios_especiales", "caja_admin", "precios_lote", "cuenta_corriente_admin", "costos"]]);
    }
    if (c.slug === "sucursal-centro") miembros.push([LUCIA, "empleado", []]);
    if (c.slug === "aura") miembros.push([SOFIA, "viewer", []]);
    for (const [user_id, role, permissions] of miembros) {
      t.catalog_members.push({ catalog_id: c.id, user_id, role, permissions, created_at: ahora(), created_by: SERGIO });
    }

    const tiers = NIVELES.map(([name, code, factor], i) => {
      const fila = {
        id: id("d"), catalog_id: c.id, name, code, sort_order: i, is_default: i === 0,
        is_active: true, created_at: ahora(), updated_at: ahora(),
      };
      t.price_tiers.push(fila);
      return { id: fila.id, factor };
    });

    const cats = CATEGORIAS.map((name, i) => {
      const fila = {
        id: id("e"), catalog_id: c.id, parent_id: null, name,
        slug: name.toLowerCase(), sort_order: i, is_active: true,
        created_at: ahora(), updated_at: ahora(),
      };
      t.categories.push(fila);
      return fila.id;
    });

    const variantesPorSku = new Map<string, string>();
    for (const [nombre, marca, ci, pres] of PRODUCTOS) {
      const pid = id("f");
      t.products.push({
        id: pid, catalog_id: c.id, name: nombre, description: null, brand: marca,
        base_sku: pres[0][1].split("-")[0], primary_category_id: cats[ci], status: "active",
        is_deleted: false, deleted_at: null, deleted_by: null, attributes: {},
        created_at: haceHoras(500), updated_at: haceHoras(48), created_by: SERGIO, updated_by: SERGIO,
      });
      t.product_categories.push({ product_id: pid, category_id: cats[ci], catalog_id: c.id, is_primary: true, created_at: ahora() });
      pres.forEach(([pn, sku, tam, uni, costo, stock, minimo], pos) => {
        const vid = id("b");
        variantesPorSku.set(sku, vid);
        t.product_variants.push({
          id: vid, catalog_id: c.id, product_id: pid, name: pn, sku, size_value: tam, size_unit: uni,
          barcode: null, stock, min_stock: minimo, cost: costo, is_active: true, is_deleted: false,
          position: pos, attributes: {}, created_at: haceHoras(500), updated_at: haceHoras(48),
          created_by: SERGIO, updated_by: SERGIO,
        });
        for (const tier of tiers) {
          t.variant_prices.push({
            id: id("9"), catalog_id: c.id, variant_id: vid, price_tier_id: tier.id,
            price: Math.round(costo * tier.factor), currency: "ARS",
            created_at: ahora(), updated_at: ahora(), updated_by: SERGIO,
          });
        }
      });
    }

    t.suppliers.push({
      id: id("5"), catalog_id: c.id, name: "Químicos del Centro", doc_type: "CUIT",
      doc_number: "30-71234567-8", contact_name: "Raúl", email: null, phone: "351 555-0101",
      address: null, city: "Córdoba", province: "Córdoba", payment_terms: "30 días", notes: null,
      is_active: true, is_deleted: false, attributes: {}, created_at: ahora(), updated_at: ahora(),
    });

    // Clientes
    const tierId = (code: string) => t.price_tiers.find((x) => x.catalog_id === c.id && x.code === code)!.id;
    const cliente = (name: string, extra: Fila) => {
      const fila = {
        id: id("7"), catalog_id: c.id, name, doc_type: null, doc_number: null,
        tax_condition: "consumidor_final", email: null, phone: null, address: null, city: "Córdoba",
        province: "Córdoba", price_tier_id: null, assigned_seller: null, credit_limit: 0, notes: null,
        is_active: true, is_deleted: false, attributes: {}, balance: 0, next_due_date: null,
        created_at: ahora(), updated_at: ahora(), ...extra,
      };
      t.customers.push(fila);
      return fila.id as string;
    };
    const trebol = cliente("Supermercado El Trébol", {
      doc_type: "CUIT", doc_number: "30-70999888-1", tax_condition: "responsable_inscripto",
      price_tier_id: tierId("supermercado"), credit_limit: 500000, email: "compras@eltrebol.demo",
      assigned_seller: MATIAS,
    });
    const pepe = cliente("Almacén Don Pepe", {
      doc_type: "CUIT", doc_number: "20-28111222-3", tax_condition: "monotributo",
      price_tier_id: tierId("mayorista_1"), credit_limit: 100000, phone: "351 555-0202",
    });
    cliente("María Gómez", { doc_type: "DNI", doc_number: "33444555", email: "maria@demo.local" });
    const total = cliente("Limpieza Total SRL", {
      doc_type: "CUIT", doc_number: "30-71555666-9", tax_condition: "responsable_inscripto",
      price_tier_id: tierId("revendedor"), credit_limit: 300000,
    });

    const mov = (customer_id: string, kind: string, amount: number, due: number | null, note: string) =>
      t.customer_transactions.push({
        id: id("6"), catalog_id: c.id, customer_id, kind, amount, due_date: due == null ? null : diasDesdeHoy(due),
        note, is_deleted: false, created_at: haceHoras(72), updated_at: haceHoras(72),
        created_by: MATIAS, updated_by: MATIAS, order_id: null, receipt_id: null,
      });
    mov(trebol, "cargo", 180000, 10, "Factura A 0001-00001234");
    mov(pepe, "cargo", 95000, -2, "Factura B 0001-00004567");

    t.customer_prices.push({
      id: id("8"), catalog_id: c.id, customer_id: total, variant_id: variantesPorSku.get("LAV-5L"),
      price: 6100, reason: "Acuerdo por volumen mensual", ends_on: null,
      created_at: haceHoras(100), updated_at: haceHoras(100), created_by: MATIAS, updated_by: MATIAS,
    });

    // Pedidos que llegaron por la tienda y por WhatsApp (solo en los ecommerce)
    if (c.kind === "ecommerce") {
      const pedido = (num: number, channel: string, channel_name: string, contacto: string, items: [string, number][], horas: number) => {
        const oid = id("3");
        let tot = 0;
        items.forEach(([sku, q], i) => {
          const v = t.product_variants.find((x) => x.catalog_id === c.id && x.sku === sku)!;
          const p = t.products.find((x) => x.id === v.product_id)!;
          const precio = t.variant_prices.find((x) => x.variant_id === v.id && x.price_tier_id === tiers[0].id)!.price as number;
          tot += precio * q;
          t.order_items.push({
            id: id("2"), catalog_id: c.id, order_id: oid, variant_id: v.id, position: i + 1,
            product_name: p.name, variant_name: v.name, sku, quantity: q, list_price: precio,
            unit_price: precio, price_source: "lista", price_reason: null, save_special: false,
            unit_cost: v.cost, line_total: precio * q, created_at: haceHoras(horas),
          });
        });
        t.orders.push({
          id: oid, catalog_id: c.id, number: num, channel, channel_name, external_ref: `EXT-${num}`,
          status: "nuevo", customer_id: null, contact_name: contacto, contact_phone: "351 555-0303",
          contact_email: null, delivery_address: "Av. Colón 1234, Córdoba", notes: "Entregar por la tarde",
          payment_terms: "contado", due_date: null, total: tot, paid_total: 0, collect_on_delivery: false,
          confirmed_at: null, confirmed_by: null, delivered_at: null, delivered_by: null,
          cancelled_at: null, cancelled_by: null, cancel_reason: null,
          created_at: haceHoras(horas), updated_at: haceHoras(horas), created_by: null, updated_by: null,
        });
      };
      pedido(1, "tienda", `Tienda ${c.name}`, "Juana Pérez", [["LAV-1L", 3], ["DET-750", 2]], 5);
      pedido(2, "whatsapp", "Bot WhatsApp", "Carlos Ruiz", [["PIS-5L", 4]], 2);
      t.channel_keys.push({
        id: id("4"), catalog_id: c.id, channel: "tienda", name: `Tienda ${c.name}`,
        key_prefix: "ped_demo12", key_hash: `demo-${c.slug}`, is_active: true,
        last_used_at: haceHoras(5), created_at: haceHoras(200), updated_at: haceHoras(200),
        created_by: SERGIO, updated_by: SERGIO,
      });
    }

    // Una caja cerrada de ayer con faltante (para ver el arqueo)
    if (c.slug === "aromas") {
      t.cash_sessions.push({
        id: id("1"), catalog_id: c.id, user_id: LUCIA, status: "cerrada", opened_at: haceHoras(30),
        opening_amount: 20000, closed_at: haceHoras(22), closed_by: LUCIA, expected_cash: 20000,
        counted_cash: 19500, difference: -500, closing_note: "Faltó cambio, lo reviso mañana",
        created_at: haceHoras(30), updated_at: haceHoras(22),
      });
    }
  }
  agregarHistorial(t);
  return t;
}

// ------------------------------------------------------------
// Historial inventado de 3 meses: ventas, cobros, cajas y gastos, para que
// Estadísticas tenga qué mostrar. Determinístico (misma semilla, mismos datos).
// ------------------------------------------------------------
function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function agregarHistorial(t: Tablas) {
  const rnd = azar(20261210);
  const entre = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const elegir = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const hoy = diasDesdeHoy(0);
  const enArg = (fecha: string, hora: number) => new Date(`${fecha}T${String(hora).padStart(2, "0")}:00:00-03:00`).toISOString();
  const metodos = ["efectivo", "efectivo", "transferencia", "transferencia", "mercado_pago", "debito", "credito"];
  const id = () => crypto.randomUUID();

  // Matías es dueño: ve Estadísticas (y puede designar a otros)
  t.finance_access.push({ user_id: MATIAS, role: "dueno", created_at: haceHoras(2000), created_by: SERGIO });

  const intensidad: Record<string, number> = { aura: 5, aromas: 8, "sucursal-centro": 6, "sucursal-norte": 4 };

  for (const cat of t.catalogs) {
    const cid = cat.id as string;
    const variantes = t.product_variants.filter((v) => v.catalog_id === cid);
    const tiers = t.price_tiers.filter((x) => x.catalog_id === cid);
    const general = tiers.find((x) => x.is_default)!;
    const clientes = t.customers.filter((c) => c.catalog_id === cid);
    const precio = (vid: unknown, tier: unknown) =>
      Number(t.variant_prices.find((p) => p.variant_id === vid && p.price_tier_id === tier)!.price);
    const vendedor = cat.slug === "sucursal-centro" ? LUCIA : MATIAS;

    for (let dia = 92; dia >= 1; dia--) {
      const fecha = diasDesdeHoy(-dia);
      const domingo = new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0;
      if (domingo) continue;
      // una caja por día y lugar
      const sesion = {
        id: id(), catalog_id: cid, user_id: vendedor, status: "cerrada", opened_at: enArg(fecha, 9),
        opening_amount: 20000, closed_at: enArg(fecha, 19), closed_by: vendedor, expected_cash: 0,
        counted_cash: 0, difference: 0, closing_note: null as string | null, created_at: enArg(fecha, 9), updated_at: enArg(fecha, 19),
      };
      let efectivo = 20000;
      const cantidad = entre(0, intensidad[cat.slug as string] ?? 2);
      for (let n = 0; n < cantidad; n++) {
        const oid = id();
        const cli = rnd() < 0.45 ? elegir(clientes) : null;
        const tier = cli?.price_tier_id ?? general.id;
        const cc = !!cli && rnd() < 0.4;
        const hora = entre(9, 18);
        const confirmado = enArg(fecha, hora);
        let total = 0;
        const renglones = entre(1, 3);
        const usadas = new Set<unknown>();
        for (let r = 0; r < renglones; r++) {
          const v = elegir(variantes);
          if (usadas.has(v.id)) continue;
          usadas.add(v.id);
          const prod = t.products.find((p) => p.id === v.product_id)!;
          const q = entre(1, cli ? 12 : 4);
          const lista = precio(v.id, tier);
          let unit = lista;
          let source = "lista";
          let reason: string | null = null;
          const dado = rnd();
          if (dado < 0.05) { unit = Math.round(lista * 0.88); source = "manual"; reason = "Acuerdo por volumen"; }
          else if (dado < 0.06) { unit = Math.round(Number(v.cost) * 0.9); source = "manual"; reason = "Liquidación"; }
          t.order_items.push({
            id: id(), catalog_id: cid, order_id: oid, variant_id: v.id, position: r + 1, product_name: prod.name,
            variant_name: v.name, sku: v.sku, quantity: q, list_price: lista, unit_price: unit, price_source: source,
            price_reason: reason, save_special: false, unit_cost: v.cost, line_total: unit * q, created_at: confirmado,
          });
          total += unit * q;
        }
        const cancelado = rnd() < 0.03;
        const canal = cat.kind === "ecommerce" ? elegir(["panel", "tienda", "tienda", "whatsapp"]) : "panel";
        t.orders.push({
          id: oid, catalog_id: cid, number: 0, channel: canal, channel_name: canal === "tienda" ? `Tienda ${cat.name}` : canal === "whatsapp" ? "Bot WhatsApp" : null,
          external_ref: null, status: cancelado ? "cancelado" : "entregado", customer_id: cli?.id ?? null,
          contact_name: cli ? null : elegir(["Juana Pérez", "Carlos Ruiz", "Ana Torres", "Luis Gómez", "Mostrador"]),
          contact_phone: null, contact_email: null, delivery_address: null, notes: null,
          payment_terms: cc ? "cuenta_corriente" : "contado", due_date: cc ? diasDesdeHoy(-dia + 30) : null,
          total, paid_total: cc || cancelado ? 0 : total, collect_on_delivery: false,
          confirmed_at: confirmado, confirmed_by: vendedor, delivered_at: cancelado ? null : confirmado, delivered_by: vendedor,
          cancelled_at: cancelado ? enArg(fecha, Math.min(hora + 1, 19)) : null, cancelled_by: cancelado ? MATIAS : null,
          cancel_reason: cancelado ? elegir(["El cliente se arrepintió", "Pedido duplicado"]) : null,
          created_at: confirmado, updated_at: confirmado, created_by: vendedor, updated_by: vendedor,
        });
        if (cancelado) continue;
        if (cc) {
          t.customer_transactions.push({
            id: id(), catalog_id: cid, customer_id: cli!.id, kind: "cargo", amount: total, due_date: diasDesdeHoy(-dia + 30),
            note: "Pedido", is_deleted: false, created_at: confirmado, updated_at: confirmado, created_by: vendedor,
            updated_by: vendedor, order_id: oid, receipt_id: null,
          });
          continue;
        }
        const rid = id();
        const metodo = elegir(metodos);
        t.receipts.push({
          id: rid, catalog_id: cid, number: 0, session_id: sesion.id, customer_id: cli?.id ?? null, order_id: oid,
          total, note: null, status: "valido", voided_at: null, voided_by: null, void_reason: null, emailed_at: null,
          created_at: confirmado, updated_at: confirmado, created_by: vendedor,
        });
        t.receipt_lines.push({ id: id(), catalog_id: cid, receipt_id: rid, method: metodo, amount: total, reference: null });
        if (metodo === "efectivo") efectivo += total;
      }
      // cobros de cuenta corriente de vez en cuando
      if (clientes.length && rnd() < 0.25) {
        const cli = elegir(clientes);
        const monto = entre(20, 90) * 1000;
        const rid = id();
        const ts = enArg(fecha, 17);
        t.receipts.push({
          id: rid, catalog_id: cid, number: 0, session_id: sesion.id, customer_id: cli.id, order_id: null, total: monto,
          note: null, status: "valido", voided_at: null, voided_by: null, void_reason: null, emailed_at: null,
          created_at: ts, updated_at: ts, created_by: vendedor,
        });
        t.receipt_lines.push({ id: id(), catalog_id: cid, receipt_id: rid, method: "transferencia", amount: monto, reference: null });
        t.customer_transactions.push({
          id: id(), catalog_id: cid, customer_id: cli.id, kind: "pago", amount: -monto, due_date: null, note: "Recibo",
          is_deleted: false, created_at: ts, updated_at: ts, created_by: vendedor, updated_by: vendedor, order_id: null, receipt_id: rid,
        });
      }
      const dif = rnd() < 0.08 ? elegir([-1500, -500, -200, 300]) : 0;
      Object.assign(sesion, {
        expected_cash: efectivo, counted_cash: efectivo + dif, difference: dif,
        closing_note: dif ? (dif < 0 ? "Faltó cambio" : "Sobró, lo reviso") : null,
      });
      t.cash_sessions.push(sesion);
    }

    // numeración correlativa por lugar (pedidos y recibos)
    const ordenar = (xs: Record<string, unknown>[]) => xs.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    ordenar(t.orders.filter((o) => o.catalog_id === cid)).forEach((o, i) => (o.number = i + 1));
    ordenar(t.receipts.filter((r) => r.catalog_id === cid)).forEach((r, i) => (r.number = i + 1));
  }

  // Gastos fijos y variables de los últimos 3 meses
  const lugar = (slug: string) => t.catalogs.find((c) => c.slug === slug)!.id;
  const gasto = (fecha: string, catalog_id: unknown, category: string, description: string, amount: number, recurring: boolean, method = "transferencia", supplier: string | null = null) => {
    if (fecha > hoy) return;
    t.expenses.push({
      id: id(), catalog_id, category, description, amount, expense_date: fecha, payment_method: method,
      supplier_name: supplier, receipt_ref: null, is_recurring: recurring, is_deleted: false, deleted_at: null,
      deleted_by: null, delete_reason: null, created_at: enArg(fecha, 10), updated_at: enArg(fecha, 10),
      created_by: MATIAS, updated_by: MATIAS,
    });
  };
  for (let m = 2; m >= 0; m--) {
    const base = new Date(`${hoy}T12:00:00Z`);
    base.setUTCDate(1);
    base.setUTCMonth(base.getUTCMonth() - m);
    const mes = base.toISOString().slice(0, 7);
    const ajuste = 1 + (2 - m) * 0.04; // la inflación también en el demo
    const r = (n: number) => Math.round((n * ajuste) / 100) * 100;
    gasto(`${mes}-05`, null, "sueldos", "Sueldos administración", r(850000), true);
    gasto(`${mes}-05`, lugar("sucursal-centro"), "sueldos", "Sueldos Sucursal Centro", r(720000), true);
    gasto(`${mes}-05`, lugar("sucursal-norte"), "sueldos", "Sueldos Sucursal Norte", r(640000), true);
    gasto(`${mes}-10`, null, "honorarios", "Honorarios del contador", r(180000), true, "transferencia", "Estudio Contable Ríos");
    gasto(`${mes}-01`, lugar("sucursal-centro"), "alquiler", "Alquiler local Centro", r(650000), true, "transferencia", "Inmobiliaria Sol");
    gasto(`${mes}-01`, lugar("sucursal-norte"), "alquiler", "Alquiler local Norte", r(520000), true, "transferencia", "Inmobiliaria Sol");
    gasto(`${mes}-01`, lugar("aromas"), "alquiler", "Alquiler depósito", r(480000), true, "transferencia", "Depósitos del Sur");
    gasto(`${mes}-12`, lugar("sucursal-centro"), "servicios", "Luz local Centro", r(entre(55, 90) * 1000), true, "debito_automatico", "EPEC");
    gasto(`${mes}-12`, lugar("sucursal-norte"), "servicios", "Luz local Norte", r(entre(40, 70) * 1000), true, "debito_automatico", "EPEC");
    gasto(`${mes}-08`, null, "servicios", "Internet y telefonía", r(45000), true, "debito_automatico", "Fibertel");
    gasto(`${mes}-15`, lugar("aura"), "publicidad", "Publicidad en redes (Aura)", r(entre(90, 160) * 1000), false, "tarjeta", "Meta");
    gasto(`${mes}-15`, lugar("aromas"), "publicidad", "Publicidad en redes (Aromas)", r(entre(110, 180) * 1000), false, "tarjeta", "Meta");
    gasto(`${mes}-20`, lugar("aromas"), "mercaderia", "Compra de mercadería", r(entre(900, 1400) * 1000), false, "transferencia", "Químicos del Centro");
    gasto(`${mes}-18`, lugar("aromas"), "fletes", "Fletes de reparto", r(entre(60, 95) * 1000), false, "efectivo", "Fletes Rápido");
    gasto(`${mes}-20`, null, "impuestos", "Ingresos Brutos", r(entre(150, 220) * 1000), false);
    gasto(`${mes}-25`, null, "comisiones", "Comisiones Mercado Pago y banco", r(entre(30, 60) * 1000), false, "debito_automatico");
    if (m === 1) gasto(`${mes}-22`, lugar("sucursal-centro"), "mantenimiento", "Arreglo de la persiana", 85000, false, "efectivo");
  }
}
