/* Modelo de cálculo: compra de la casa de Foios y venta del piso.
   Funciones puras, sin DOM. Importes en euros. */
function pmt(capital, tipoAnual, anios) {
  if (!(capital > 0)) return 0;
  var i = tipoAnual / 100 / 12;
  var n = anios * 12;
  if (i === 0) return capital / n;
  return (capital * i) / (1 - Math.pow(1 + i, -n));
}

/* IRPF base del ahorro (escala estatal + autonómica vigente: 19-21-23-27-30 %). */
function irpfAhorro(ganancia) {
  if (!(ganancia > 0)) return 0;
  var tramos = [
    [6000, 0.19],
    [44000, 0.21],
    [150000, 0.23],
    [100000, 0.27],
    [Infinity, 0.3]
  ];
  var resto = ganancia;
  var total = 0;
  for (var k = 0; k < tramos.length && resto > 0; k++) {
    var parte = Math.min(resto, tramos[k][0]);
    total += parte * tramos[k][1];
    resto -= parte;
  }
  return total;
}

var DEFAULTS = {
  precio: 395000,
  obras: 75000,
  obrasAntes: 30000,
  venta: 395000,
  ahorros: 75000, /* tus ahorros que pones en la compra */
  padres: 100000,
  hipoteca: 'muface',
  tipo: 2.6,
  plazo: 30,
  honorariosCompra: 1.5,
  honorariosVenta: 2.5,
  iva: 21,
  itp: 9,
  gastosCompra: 2800,
  otrosVenta: 4100,
  pendiente: 56000,
  cuotaActual: 350,
  ahorrosTotales: 100000, /* tus ahorros totales */
  ahorrosJulia: 25000, /* ahorros totales de Julia */
  colchonMin: 25000, /* colchón mínimo de cada uno */
  ingresos: 5833,
  titularidad: 75,
  hipotecaMax: true,
  hipotecaPedida: null,
  efectivoJulia: 0,
  valorAdquisicion: 250000,
  ltv: 80,
  tasacion: 0,
  amortCuadra: true, /* amortizar lo justo para que no haya donación */
  amortPct: 54,
  colchonObjetivo: null,
  repartoHip: 50,
  m2: 285,
  mediana: 1394
};

function calcular(p) {
  var r = {};
  var iva = 1 + p.iva / 100;

  /* Compra */
  r.itp = p.precio * (p.itp / 100);
  r.honorariosCompra = p.precio * (p.honorariosCompra / 100) * iva;
  r.totalCompra = p.precio + r.itp + r.honorariosCompra + p.gastosCompra;
  r.obrasAntes = Math.min(p.obrasAntes, p.obras);
  r.obrasDespues = p.obras - r.obrasAntes;
  r.pagarAhora = r.totalCompra + r.obrasAntes;
  var efJulia = p.efectivoJulia || 0;
  r.disponible = p.ahorros + p.padres + efJulia; /* efectivo que entra: tus ahorros, tus padres y el de Julia */
  r.baseTasacion = p.tasacion > 0 ? Math.min(p.precio, p.tasacion) : p.precio;
  r.maxHipoteca = r.baseTasacion * (p.ltv / 100);
  var falta = r.pagarAhora - r.disponible;
  r.hipotecaNecesaria = Math.max(0, falta);
  var auto = Math.max(0, Math.min(falta, r.maxHipoteca));
  var pedida = auto;
  if (p.hipotecaMax) { pedida = r.maxHipoteca; }
  else if (p.hipotecaPedida !== null && p.hipotecaPedida !== undefined) { pedida = Math.min(Math.max(0, p.hipotecaPedida), r.maxHipoteca); }
  r.hipotecaAlComprar = pedida;
  r.hipotecaAutomatica = auto; /* lo estrictamente necesario */
  r.hipotecaDeMas = Math.max(0, pedida - Math.max(0, falta)); /* hipoteca por encima de lo necesario: queda como efectivo */
  r.faltaEntrada = Math.max(0, falta - pedida);
  r.sobraPrestamo = Math.max(0, pedida - falta);
  /* Tasación por debajo de la cual el 80 % no cubre lo que falta y habría que tirar de tu colchón */
  r.tasacionMinima = r.hipotecaNecesaria / (p.ltv / 100);
  r.precioM2 = p.m2 > 0 ? p.precio / p.m2 : 0;
  /* Colchones por persona. El tuyo: lo que no pones, menos lo que falte, más lo que sobre de hipoteca
     (pones tú todo el efectivo y luego amortizas tú). El de Julia: lo que no pone. */
  r.liquidoTrasCompra = p.ahorrosTotales - p.ahorros - r.faltaEntrada + r.sobraPrestamo;
  r.colchonJulia = (p.ahorrosJulia || 0) - efJulia;

  /* Aportaciones a la compra (sin obras). Julia: su efectivo + su parte de la hipoteca final. Tú: el resto,
     que incluye tu efectivo, lo que amortizas y tu parte de la hipoteca final. */
  var rep = (p.repartoHip || 0) / 100;
  r.aportTotal = r.totalCompra;
  r.juliaPctEscritura = 1 - p.titularidad / 100;
  r.juliaDebida = r.juliaPctEscritura * r.aportTotal; /* lo que debería aportar para tener su porcentaje */
  /* Amortización que cuadra aportación y escritura con el reparto de hipoteca elegido */
  r.amortCuadrar = rep > 0 ? Math.max(0, r.hipotecaAlComprar - (r.juliaDebida - efJulia) / rep) : null;

  /* Venta del piso */
  r.honorariosVenta = p.venta * (p.honorariosVenta / 100) * iva;
  r.netoVenta = p.venta - p.pendiente - r.honorariosVenta - p.otrosVenta;
  r.caja = r.netoVenta - p.padres - r.obrasDespues;
  var maxAmort = Math.max(0, Math.min(r.caja, r.hipotecaAlComprar));
  r.liquidoSinAmortizar = r.liquidoTrasCompra + r.caja; /* efectivo máximo que puedes quedarte */
  r.colchonMinimoPosible = r.liquidoSinAmortizar - maxAmort; /* efectivo si amortizas todo lo posible */
  r.maxAmort = maxAmort;
  r.amortCuadrarPosible = r.amortCuadrar !== null && r.amortCuadrar <= maxAmort + 1;
  var objetivo = (p.colchonObjetivo !== null && p.colchonObjetivo !== undefined && p.colchonObjetivo >= 0) ? p.colchonObjetivo : null;
  /* Tres modos: lo justo para que no haya donación (por defecto), un efectivo objetivo o un porcentaje */
  if (p.amortCuadra && r.amortCuadrar !== null) {
    r.amortModo = 'cuadra';
    r.amortizacion = Math.max(0, Math.min(maxAmort, r.amortCuadrar));
  } else if (objetivo !== null) {
    r.amortModo = 'objetivo';
    r.amortizacion = Math.max(0, Math.min(maxAmort, r.liquidoSinAmortizar - objetivo));
  } else {
    r.amortModo = 'pct';
    r.amortizacion = maxAmort * (p.amortPct / 100);
  }
  r.amortPctEf = maxAmort > 0 ? (r.amortizacion / maxAmort) * 100 : 0;
  r.colchonObjetivoAlcanzable = r.amortModo !== 'objetivo' || (objetivo >= r.colchonMinimoPosible - 1 && objetivo <= r.liquidoSinAmortizar + 1);
  r.hipotecaFinal = r.hipotecaAlComprar - r.amortizacion;
  r.sobraTrasVender = Math.max(0, r.caja - r.hipotecaAlComprar);
  r.faltaTrasVender = Math.max(0, -r.caja);
  r.liquidoFinal = r.liquidoTrasCompra + (r.caja - r.amortizacion); /* tu efectivo final */
  r.colchonTuMin = Math.min(r.liquidoTrasCompra, r.liquidoFinal); /* tu punto más bajo */
  r.colchonTotalFinal = r.liquidoFinal + r.colchonJulia;

  r.juliaAporta = efJulia + rep * r.hipotecaFinal;
  r.aportTu = r.aportTotal - r.juliaAporta;
  r.aportTuPct = r.aportTotal > 0 ? r.aportTu / r.aportTotal : 0;
  r.juliaPct = 1 - r.aportTuPct;
  r.regalo = r.juliaDebida - r.juliaAporta; /* >0: le regalas tú; <0: te regala ella */

  /* Obras: se reparten por escrito aparte, a prorrata de la titularidad */
  r.obrasJulia = p.obras * r.juliaPctEscritura;
  r.obrasTuyas = p.obras - r.obrasJulia;

  /* Cuotas */
  r.cuotaAlComprar = pmt(r.hipotecaAlComprar, p.tipo, p.plazo);
  r.cuotaMientrasVendeis = r.cuotaAlComprar + p.cuotaActual;
  r.cuotaFinal = pmt(r.hipotecaFinal, p.tipo, p.plazo);
  r.cuotaJulia = r.cuotaFinal * rep;
  r.cuotaTu = r.cuotaFinal - r.cuotaJulia;

  /* Comisión por amortizar */
  if (p.hipoteca === 'muface') {
    r.comisionTope = 0;
  } else {
    var libre = p.hipoteca === 'otro' ? 0 : 0.25 * r.hipotecaAlComprar;
    r.comisionTope = 0.02 * Math.max(0, r.amortizacion - libre);
  }

  /* Hacienda */
  r.importeObtenido = r.netoVenta; /* venta - hipoteca pendiente - gastos de venta (confirmar con gestor) */
  r.parteTuya = r.totalCompra * (p.titularidad / 100);
  r.titularidadMinima = r.totalCompra > 0 ? r.importeObtenido / r.totalCompra : 0;
  r.ventaMaxCubierta = (r.parteTuya + p.pendiente + p.otrosVenta) / (1 - (p.honorariosVenta / 100) * iva);
  r.reinvierteTodo = r.parteTuya >= r.importeObtenido;
  r.sinReinvertir = Math.max(0, r.importeObtenido - r.parteTuya);
  r.plusvalia = p.venta - r.honorariosVenta - p.otrosVenta - p.valorAdquisicion;
  r.irpfSinExencion = irpfAhorro(r.plusvalia);
  /* Art. 38: la ganancia exenta es proporcional a lo reinvertido; tributa la parte no reinvertida */
  r.proporcionSinReinvertir = r.importeObtenido > 0 ? Math.min(1, r.sinReinvertir / r.importeObtenido) : 0;
  r.gananciaSujeta = Math.max(0, r.plusvalia) * r.proporcionSinReinvertir;
  r.irpfNoReinvertido = irpfAhorro(r.gananciaSujeta);
  r.juliaMaxReinvertir = Math.max(0, 1 - r.titularidadMinima); /* % máximo de Julia sin pagar IRPF */

  /* Ratios */
  r.ratioMientrasVendeis = p.ingresos > 0 ? r.cuotaMientrasVendeis / p.ingresos : 0;
  r.ratioFinal = p.ingresos > 0 ? r.cuotaFinal / p.ingresos : 0;
  r.honorariosTotales = r.honorariosCompra + r.honorariosVenta;
  return r;
}

/* IRPF de lo no reinvertido según el porcentaje (0-100) que tenga Julia */
function costeJulia(p, juliaPct) {
  var q = Object.assign({}, p, { titularidad: 100 - juliaPct });
  var r = calcular(q);
  return { juliaPct: juliaPct, sinReinvertir: r.sinReinvertir, irpf: r.irpfNoReinvertido };
}

if (typeof module !== 'undefined') {
  module.exports = { pmt: pmt, irpfAhorro: irpfAhorro, calcular: calcular, costeJulia: costeJulia, DEFAULTS: DEFAULTS };
}
