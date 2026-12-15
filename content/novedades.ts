/**
 * NOVEDADES del panel (sección «Novedades» del menú).
 *
 * Cada vez que se publica una versión, agregar una entrada ARRIBA con:
 * - la misma versión que `package.json` (el footer muestra esa versión),
 * - la fecha de publicación,
 * - los cambios contados en simple, para Matías y los empleados.
 */
export interface Novedad {
  version: string;
  /** "2026-11-18" */
  fecha: string;
  titulo: string;
  cambios: string[];
}

export const NOVEDADES: Novedad[] = [
  {
    version: "0.22.0",
    fecha: "2026-12-15",
    titulo: "Entrar con Google y contraseña para dar de baja productos",
    cambios: [
      "Se puede entrar al panel con la cuenta de Google (solo las cuentas ya dadas de alta, con el mismo email).",
      "Para dar de baja un producto hay que escribir la contraseña. Quien entró con Google no la necesita.",
      "Las alertas de lentitud respetan su tope aunque lleguen muchas a la vez.",
    ],
  },
  {
    version: "0.21.0",
    fecha: "2026-12-15",
    titulo: "Las tiendas cargan solo lo que cambió",
    cambios: [
      "Aura y Aromas guardan una copia del catálogo en el navegador de cada cliente y la muestran al instante al volver a entrar.",
      "Después consultan un índice liviano del panel: si no cambió nada no descargan nada; si cambiaste un producto (precio, stock, fotos, nombre), bajan solo ese.",
      "La actualización automática cada 5 minutos también pasó a ser liviana. Si algo falla, la tienda vuelve a la carga completa de siempre.",
    ],
  },
  {
    version: "0.20.0",
    fecha: "2026-12-15",
    titulo: "Avisos de lentitud y de límites, cuentas protegidas",
    cambios: [
      "Si algo tarda más de 5 segundos, el panel avisa «Está tardando más de lo normal» y lo deja anotado para los administradores generales.",
      "Nueva pantalla «Estado del sistema» (inicio, administradores generales): cuánto se usa de la base de datos y de los archivos, gente conectada y esperas largas. Avisa al 70 % del límite del plan y alerta al 90 %.",
      "Si hay algo para revisar, aparece un aviso arriba de todo en el inicio.",
      "La cuenta del desarrollador también quedó protegida, igual que la de Matías.",
      "Hay una cuenta de reserva de emergencia, protegida y dormida: no puede entrar hasta que el desarrollador la despierta con la clave del servidor.",
      "El inicio carga más rápido: los pedidos nuevos, las estadísticas del mes y el estado del sistema se leen al mismo tiempo.",
      "Estadísticas mucho más rápidas con muchas sucursales: la base suma todo y manda solo los totales. Un año completo de 30 sucursales pasó de 10 s a menos de 3 s; una sucursal sola, menos de 0,2 s. Los números son exactamente los mismos.",
    ],
  },
  {
    version: "0.19.0",
    fecha: "2026-12-15",
    titulo: "Administradores generales y titular del sistema",
    cambios: [
      "Matías y Agus son administradores generales: control total de tiendas, sucursales, usuarios, permisos, actividad y estadísticas.",
      "La cuenta de Matías está protegida: nadie puede darla de baja, quitarle el nivel ni borrarla.",
      "Nueva lista «Administradores generales» en «Administrar tiendas, sucursales y usuarios», desde donde se puede dar de baja a otro administrador (menos al titular y a uno mismo).",
    ],
  },
  {
    version: "0.18.0",
    fecha: "2026-12-12",
    titulo: "Más rápido y más firme con muchos usuarios a la vez",
    cambios: [
      "Ventas, productos, inicio de cada tienda y actividad cargan mucho más rápido cuando hay años de datos.",
      "Varias ventas a cuenta corriente al mismo tiempo ya no pueden pasarse juntas del límite del cliente.",
      "Si entra un cobro justo cuando se cierra la caja, el arqueo queda siempre correcto.",
      "Una deuda vencida figura «en mora» hasta que se paga. Antes dejaba de figurar al cargar cualquier otro movimiento. Los pagos cancelan primero lo más viejo.",
    ],
  },
  {
    version: "0.17.0",
    fecha: "2026-12-10",
    titulo: "Estadísticas y gastos de la empresa",
    cambios: [
      "Nueva sección «Estadísticas y gastos» en el inicio, solo para los dueños y las personas que ellos designen.",
      "Cargás los gastos de la empresa (sueldos, alquiler, servicios, impuestos, publicidad…), generales o de cada tienda/sucursal. Los fijos se copian al mes siguiente con un clic.",
      "Ves ventas, margen, gastos, resultado, cobrado y flujo de caja por día, semana o mes, comparados con el período anterior, y el resultado de cada tienda y sucursal.",
      "Productos más vendidos, mejores clientes, canales y medios de cobro.",
      "Un apartado de control: cancelaciones, descuentos dados, ventas bajo costo, diferencias de caja y recibos anulados.",
      "El informe se imprime o guarda en PDF, y se descarga en Excel para el contador. Los gastos no se borran: se anulan con motivo y todo queda en el historial.",
    ],
  },
  {
    version: "0.16.0",
    fecha: "2026-11-24",
    titulo: "El panel se instala como app",
    cambios: [
      "Ahora podés instalar el panel en el celular (Android o iPhone) o en la computadora, y abrirlo con un toque desde el ícono de la gota, en su propia ventana.",
      "En el inicio aparece el aviso «Usalo como una app», y en el menú de cada tienda o sucursal, «Instalar como app». En Chrome y Edge se instala con un clic; en iPhone te muestra el paso a paso.",
      "Si se corta internet, la app te avisa que no hay conexión. Por seguridad, los datos de clientes, ventas y caja no quedan guardados en el dispositivo.",
    ],
  },
  {
    version: "0.15.0",
    fecha: "2026-11-23",
    titulo: "Pantallas de error más claras",
    cambios: [
      "Si una página no existe o no tenés acceso, ahora lo explica con claridad y te lleva al inicio o de vuelta a donde estabas.",
      "Si algo falla al cargar, te pedimos disculpas, podés reintentar y aparece un código para avisarnos si se repite.",
      "Si se corta internet, te avisa que es la conexión y que no se perdió nada de lo guardado.",
      "Dentro de una tienda o sucursal, el error aparece sin perder el menú.",
    ],
  },
  {
    version: "0.14.0",
    fecha: "2026-11-23",
    titulo: "Pantalla principal renovada",
    cambios: [
      "Nueva pantalla de inicio: saludo con la fecha, las tiendas online y los locales separados, y cada uno con sus iniciales y su color.",
      "Cada tienda y sucursal muestra cuántos pedidos nuevos tiene sin confirmar, para saber de un vistazo dónde hay trabajo.",
      "Las novedades del panel ahora también se ven en el inicio, con lo último que cambió y el historial completo.",
    ],
  },
  {
    version: "0.13.0",
    fecha: "2026-11-23",
    titulo: "Tiendas online y sucursales separadas",
    cambios: [
      "La pantalla principal ahora muestra las tiendas online (Aura, Aromas) y «Sucursales». Dentro de Sucursales aparecen los locales.",
      "Cada sucursal es un panel independiente, con sus propios productos, precios, clientes, stock, ventas, caja y equipo.",
      "Cada persona ve solo las tiendas y sucursales que tiene asignadas. El administrador de cada una decide qué ve y qué puede hacer cada empleado, y revisa todo en «Actividad».",
      "Las sucursales no tienen promos ni pedidos de la tienda online: eso queda solo en Aura y Aromas.",
    ],
  },
  {
    version: "0.12.0",
    fecha: "2026-11-23",
    titulo: "Caja y cobranzas con recibo",
    cambios: [
      "Nueva sección «Caja»: cada uno abre su caja con el efectivo inicial, cobra, y al final del día la cierra contando el efectivo. Si hay sobrante o faltante queda registrado con una nota.",
      "Cobros con efectivo, transferencia, Mercado Pago o tarjeta, uno o varios a la vez, con cálculo de vuelto.",
      "Cada cobro tiene un recibo numerado para imprimir. Si el cliente tiene email, se lo mandamos (cuando esté activado el envío de mails).",
      "Los pagos de cuenta corriente se registran con «Registrar cobro» desde la ficha del cliente: se descuentan de su deuda y quedan en la caja.",
      "Al confirmar una venta de contado se cobra en el momento, o se marca «cobrar al entregar». Un pedido sin cobrar no se puede marcar como Entregado.",
      "Los recibos no se borran: un encargado los anula con motivo. Nuevo permiso «Caja» para ver todas las cajas y anular recibos.",
    ],
  },
  {
    version: "0.11.0",
    fecha: "2026-11-23",
    titulo: "Ventas: todos los pedidos en un solo lugar",
    cambios: [
      "Nueva sección «Ventas» en el menú: cargás ventas desde el panel y ves los pedidos de las tiendas online y de WhatsApp en la misma bandeja, separados por estado (Nuevo, Confirmado, Preparando, En reparto, Entregado).",
      "El precio sale solo: el especial del cliente si tiene, si no el de su nivel de precio.",
      "Al confirmar una venta se descuenta el stock y, si es a cuenta corriente, se carga la deuda con su vencimiento. Si no alcanza el stock o el cliente supera su límite, avisa.",
      "En una venta podés cambiar el precio de un renglón (con permiso y motivo): vale solo para esa venta o, si lo marcás, queda fijo para el cliente.",
      "Los pedidos de las tiendas y del bot entran como Nuevo y no tocan stock ni deuda hasta que alguien los confirma. Las claves de cada canal se manejan en «Ventas» → «Canales» (administradores).",
      "Cada pedido se imprime como comprobante para firmar la entrega (no válido como factura).",
      "En la ficha del cliente se ven sus últimos pedidos, con un acceso para venderle directo.",
    ],
  },
  {
    version: "0.10.0",
    fecha: "2026-11-22",
    titulo: "Precios especiales por cliente y más control",
    cambios: [
      "En la ficha de cada cliente, nueva sección «Precios especiales»: le das a ese cliente un precio distinto en un producto, con motivo y vencimiento opcional. No cambia el precio general, ni el de otros clientes, ni la tienda online.",
      "Nuevo permiso «Precios especiales por cliente» para darle a un empleado. Un precio especial por debajo del costo solo lo puede dar un administrador.",
      "Si un precio queda por debajo del costo, se marca en rojo y pide confirmar antes de guardar. El casillero chico al lado del precio es el % de ganancia.",
      "Más control sobre los empleados: cambiar un precio ya cargado, cambiar el nivel de precio de un cliente y cargar ajustes o notas de crédito/débito en cuenta corriente ahora requieren su permiso. Cargos y pagos los sigue cargando cualquier empleado.",
      "Emitir comprobantes fiscales queda reservado a los administradores.",
      "Recordatorio: en «Precios» podés crear todos los niveles que necesites (Mayorista 1, 2, 3, Revendedor, Supermercado…).",
    ],
  },
  {
    version: "0.9.0",
    fecha: "2026-11-18",
    titulo: "Novedades y pie de página",
    cambios: [
      "Nueva sección «Novedades» en el menú: acá se cuenta qué cambió en el panel y cuándo. Cuando hay algo nuevo que todavía no viste, aparece un puntito rojo al lado.",
      "Abajo de cada pantalla ahora figura la versión del panel.",
    ],
  },
  {
    version: "0.8.0",
    fecha: "2026-11-16",
    titulo: "ARAU, el asistente del panel",
    cambios: [
      "Botón «Preguntale a ARAU» abajo a la derecha, en todas las pantallas del catálogo.",
      "Le escribís tu duda (por ejemplo «cómo cargo un producto» o «cómo registro un pago») y te explica el paso a paso.",
      "Con el botón de los cuadraditos ves todos los temas que sabe, ordenados por sección.",
      "Si tu usuario no tiene permiso para esa tarea, te avisa a quién pedírselo.",
    ],
  },
  {
    version: "0.7.0",
    fecha: "2026-09-15",
    titulo: "Permisos a medida para cada empleado",
    cambios: [
      "El administrador puede darle permisos puntuales a cada empleado desde «Usuarios»: precios en lote, costos y proveedores, carga masiva, promos, corregir cuenta corriente y gestionar usuarios.",
      "Los empleados ahora pueden cambiar el precio de un producto ya cargado (antes solo al crearlo).",
      "El menú muestra a cada uno solo las secciones que puede usar.",
    ],
  },
  {
    version: "0.6.0",
    fecha: "2026-09-14",
    titulo: "Facturación electrónica (preparada)",
    cambios: [
      "Nueva sección «Facturación» (solo administradores) que muestra si la conexión con AFIP/ARCA está activa y qué falta para activarla.",
      "Mientras no esté configurada, aparece un puntito naranja al lado de «Facturación» en el menú.",
      "Emitir facturas desde el panel llega con el futuro módulo de Ventas.",
    ],
  },
  {
    version: "0.5.0",
    fecha: "2026-09-11",
    titulo: "Cuenta corriente de clientes y equipo propio",
    cambios: [
      "En la ficha de cada cliente: saldo, próximo vencimiento y movimientos (cargos, pagos, notas de crédito y débito, ajustes).",
      "Cada cliente puede tener un vendedor asignado.",
      "En «Clientes» se puede filtrar por quién debe, quién está en mora y por fecha de vencimiento.",
      "En el inicio, tarjeta de «Cuentas por cobrar».",
      "Aviso automático por mail al cliente y a su vendedor 4 días antes de que venza una deuda (se activa cuando esté configurado el envío de mails).",
      "Nueva sección «Usuarios»: el administrador agrega a su equipo, le cambia el rol o lo quita del catálogo.",
    ],
  },
  {
    version: "0.4.0",
    fecha: "2026-09-10",
    titulo: "Buscador más simple y mejor en el celular",
    cambios: [
      "Un mismo buscador en Productos, Clientes y Proveedores: escribís y apretás Enter.",
      "El listado de productos se ve como tarjetas en el celular y los filtros se pliegan.",
      "Marca, proveedor y costo en el listado solo los ven los administradores.",
      "Rediseño de las etiquetas, la lista de pedido y el catálogo para imprimir.",
    ],
  },
  {
    version: "0.3.0",
    fecha: "2026-09-07",
    titulo: "Clientes, proveedores, promos e impresión",
    cambios: [
      "Roles por catálogo: Administrador, Empleado y Solo lectura (antes «Editor» y «Solo lectura»).",
      "Nuevas secciones «Clientes» y «Proveedores», con sus datos fiscales y de contacto.",
      "En la ficha del proveedor se ven sus productos con costo, precio y margen, y se puede actualizar el costo de todos de una vez.",
      "Aumento de precios en lote desde «Productos», sobre lo que esté filtrado (por categoría, marca, proveedor, etc.), incluido «fijar margen sobre el costo».",
      "Nueva sección «Promos»: carrusel, productos destacados y ofertas para la tienda online.",
      "Botón «Imprimir» en Productos: etiquetas de góndola, lista para pedido o conteo y catálogo para revendedores.",
      "Buscador rápido con Ctrl+K (o ⌘K en Mac) para saltar a cualquier sección, producto, cliente o proveedor.",
    ],
  },
  {
    version: "0.2.0",
    fecha: "2026-08-31",
    titulo: "Costos y márgenes",
    cambios: [
      "Cada presentación tiene su costo, y el precio se puede calcular poniendo el % de ganancia.",
      "El SKU de la presentación ya no es obligatorio: si lo dejás vacío se genera solo.",
      "Al dar de alta un usuario, el nombre es opcional.",
    ],
  },
  {
    version: "0.1.0",
    fecha: "2026-08-31",
    titulo: "Lanzamiento del panel",
    cambios: [
      "Carga de productos con presentaciones, precios por nivel, stock e imágenes.",
      "Categorías y subcategorías.",
      "Ajuste de stock con motivo (ingreso, venta, merma, conteo).",
      "Carga masiva desde Excel o CSV con planilla modelo.",
      "Historial de cambios por producto y sección «Actividad» con todo lo que se hizo y quién lo hizo.",
      "Los productos activos se publican solos en la tienda online.",
    ],
  },
];

export const VERSION_ACTUAL = NOVEDADES[0].version;
