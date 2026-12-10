/* Modelo de cálculo: compra de la casa de Foios y venta del piso.
   Funciones puras, sin DOM. Importes en euros. */
function pmt(capital, tipoAnual, anios) {
  if (!(capital > 0) || !(anios > 0)) return 0;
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
  bbva: true, /* condiciones de BBVA: tope por endeudamiento sobre las nóminas, padres y ahorros automáticos */
  precio: 395000,
  obras: 0, /* las reformas se harían después de vender el piso */
  obrasAntes: 0,
  venta: 395000,
  ahorros: 100000, /* tus ahorros que pones en la compra (si no es automático) */
  ahorrosAuto: true, /* poner todo salvo el colchón */
  padres: 0, /* solo se usa si padresAuto es false */
  padresAuto: true, /* tus padres ponen solo lo que falte */
  padresMax: 170000,
  nominaTu: 2950, /* nómina mensual para el banco, sin prorratear pagas extra */
  nominaJulia: 3000,
  endeudPct: 100 / 3, /* la suma de cuotas no puede pasar de 1/3 de las nóminas */
  hipotecaAuto: true, /* lo necesario, hasta el máximo de BBVA */
  hipoteca: 'muface',
  tipo: 2.7,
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
  colchonMin: 0, /* colchón que guarda cada uno */
  ingresos: 5833, /* ingresos netos de los dos al mes */
  ingresosTu: 3500, /* tus ingresos netos al mes (3.000 € en 14 pagas) */
  comprador: 'dos', /* 'dos' o 'solo' */
  cancelarActual: false, /* cancelar ya la hipoteca actual con tus ahorros */
  costeCancelar: 600, /* comisión y cancelación registral, aproximado */
  titularidad: 75,
  hipotecaMax: false,
  hipotecaPedida: null,
  efectivoJulia: 0,
  valorAdquisicion: 250000,
  ltv: 80,
  tasacion: 0,
  amortCuadra: true, /* amortizar lo justo para que no haya donación */
  amortPct: 54,
  colchonObjetivo: null,
  repartoHip: 50,
  libre: 70, /* porcentaje tuyo del escenario libre (50-99) */
  m2: 285,
  mediana: 1394
};

function calcular(p0) {
  var r = {};
  /* En «Compro yo solo» Julia no figura en la escritura ni en la hipoteca */
  var solo = p0.comprador === 'solo';
  var p = solo ? Object.assign({}, p0, { titularidad: 100, repartoHip: 0, efectivoJulia: 0 }) : p0;
  r.solo = solo;
  r.titularidad = p.titularidad;
  r.repartoHip = p.repartoHip;
  r.efectivoJulia = p.efectivoJulia || 0;
  var iva = 1 + p.iva / 100;
  var ltv = p.ltv > 0 ? p.ltv / 100 : 0;

  /* Cancelar ya la hipoteca actual con tus ahorros: baja la cuota mientras vendes, pero al vender no hay
     principal pendiente que restar, así que sube el importe a reinvertir */
  var cancela = !!p.cancelarActual;
  r.cancela = cancela;
  r.costeCancelacion = cancela ? (p.costeCancelar || 0) : 0;
  r.usadoCancelar = cancela ? p.pendiente + r.costeCancelacion : 0;
  r.ahorrosLibres = p.ahorrosTotales - r.usadoCancelar; /* tus ahorros tras cancelar, si cancelas */
  r.cuotaActualEf = cancela ? 0 : p.cuotaActual;
  r.pendienteVenta = cancela ? 0 : p.pendiente;

  /* Compra */
  r.itp = p.precio * (p.itp / 100);
  r.honorariosCompra = p.precio * (p.honorariosCompra / 100) * iva;
  r.totalCompra = p.precio + r.itp + r.honorariosCompra + p.gastosCompra;
  r.obrasAntes = Math.min(p.obrasAntes, p.obras);
  r.obrasDespues = p.obras - r.obrasAntes;
  r.pagarAhora = r.totalCompra + r.obrasAntes;
  var efJulia = p.efectivoJulia || 0;
  var bbva = p.bbva !== false;
  r.bbva = bbva;
  r.baseTasacion = p.tasacion > 0 ? Math.min(p.precio, p.tasacion) : p.precio;
  r.maxLTV = r.baseTasacion * ltv;
  /* Endeudamiento (BBVA): la suma de cuotas, incluida la de tu piso mientras no esté cancelada, no pasa de 1/3 de las nóminas */
  r.nominaRef = solo ? (p.nominaTu || 0) : (p.nominaTu || 0) + (p.nominaJulia || 0);
  r.limiteCuotas = r.nominaRef * ((p.endeudPct === undefined ? 100 / 3 : p.endeudPct) / 100);
  var fu = pmt(1, p.tipo, p.plazo);
  r.maxEndeud = fu > 0 ? Math.max(0, (r.limiteCuotas - r.cuotaActualEf) / fu) : 0;
  r.maxHipoteca = bbva ? Math.min(r.maxLTV, r.maxEndeud) : r.maxLTV;
  r.topeHipoteca = bbva && r.maxEndeud < r.maxLTV ? 'endeud' : 'ltv';
  /* Tus ahorros: todo salvo el colchón (y lo que uses para cancelar), o lo que pongas a mano */
  /* No se puede poner más de lo que queda tras cancelar (antes se podían poner 100.000 y cancelar con otros 56.600 que no existen) */
  r.ahorrosPedidos = (bbva && p.ahorrosAuto !== false) ? Math.max(0, r.ahorrosLibres - (p.colchonMin || 0)) : p.ahorros;
  r.ahorros = bbva ? Math.max(0, Math.min(r.ahorrosPedidos, r.ahorrosLibres)) : r.ahorrosPedidos;
  r.ahorrosRecortados = r.ahorrosPedidos - r.ahorros > 0.5;
  var sinPadres = r.pagarAhora - r.ahorros - efJulia; /* lo que falta antes de hipoteca y padres */
  var padresAuto = bbva && p.padresAuto !== false;
  var auto = Math.max(0, Math.min(sinPadres - (padresAuto ? 0 : (p.padres || 0)), r.maxHipoteca));
  var pedida = auto;
  if (bbva) {
    if (p.hipotecaAuto === false && p.hipotecaPedida !== null && p.hipotecaPedida !== undefined) { pedida = Math.min(Math.max(0, p.hipotecaPedida), r.maxHipoteca); }
  } else if (p.hipotecaMax) { pedida = r.maxHipoteca; }
  else if (p.hipotecaPedida !== null && p.hipotecaPedida !== undefined) { pedida = Math.min(Math.max(0, p.hipotecaPedida), r.maxHipoteca); }
  /* Tus padres: solo lo que falte, hasta su tope */
  r.padresMax = p.padresMax === undefined ? Infinity : p.padresMax;
  if (padresAuto) {
    r.padresNecesario = Math.max(0, sinPadres - pedida);
    r.padres = Math.min(r.padresNecesario, r.padresMax);
  } else {
    r.padres = p.padres || 0;
    r.padresNecesario = r.padres;
  }
  r.padresExcede = r.padresNecesario > r.padresMax + 0.5;
  r.disponible = r.ahorros + r.padres + efJulia; /* efectivo que entra: tus ahorros, tus padres y el de Julia */
  var falta = r.pagarAhora - r.disponible;
  r.hipotecaNecesaria = Math.max(0, falta);
  r.hipotecaAlComprar = pedida;
  r.hipotecaAutomatica = auto; /* lo estrictamente necesario */
  r.hipotecaDeMas = Math.max(0, pedida - Math.max(0, falta)); /* hipoteca por encima de lo necesario: queda como efectivo */
  r.faltaEntrada = Math.max(0, falta - pedida);
  r.sobraPrestamo = Math.max(0, pedida - falta);
  /* Tasación por debajo de la cual el 80 % no cubre lo que falta y habría que tirar de tu colchón */
  r.tasacionMinima = ltv > 0 ? Math.min(r.hipotecaNecesaria, r.hipotecaAlComprar) / ltv : 0;
  r.precioM2 = p.m2 > 0 ? p.precio / p.m2 : 0;
  /* Colchones por persona. El tuyo: lo que no pones, menos lo que falte, más lo que sobre de hipoteca
     (pones tú todo el efectivo y luego amortizas tú). El de Julia: lo que no pone. */
  r.liquidoTrasCompra = r.ahorrosLibres - r.ahorros - r.faltaEntrada + r.sobraPrestamo;
  r.colchonJulia = (p.ahorrosJulia || 0) - efJulia;

  /* Aportaciones a la compra (sin obras). Julia: su efectivo + su parte de la hipoteca final. Tú: el resto,
     que incluye tu efectivo, lo que amortizas y tu parte de la hipoteca final. */
  var rep = (p.repartoHip || 0) / 100;
  r.aportTotal = r.totalCompra;
  r.juliaPctEscritura = 1 - p.titularidad / 100;
  r.juliaDebida = r.juliaPctEscritura * r.aportTotal; /* lo que debería aportar para tener su porcentaje */
  /* Amortización que cuadra aportación y escritura con el reparto de hipoteca elegido.
     Puede salir negativa (hipoteca demasiado pequeña para que Julia llegue a su parte) o mayor que lo que
     se puede amortizar: en los dos casos no se puede cuadrar amortizando. */
  r.amortCuadrar = rep > 0 ? r.hipotecaAlComprar - (r.juliaDebida - efJulia) / rep : null;

  /* Venta del piso */
  r.honorariosVenta = p.venta * (p.honorariosVenta / 100) * iva;
  r.netoVenta = p.venta - r.pendienteVenta - r.honorariosVenta - p.otrosVenta;
  r.caja = r.netoVenta - r.padres - r.obrasDespues;
  var maxAmort = Math.max(0, Math.min(r.caja, r.hipotecaAlComprar));
  r.liquidoSinAmortizar = r.liquidoTrasCompra + r.caja; /* efectivo máximo que puedes quedarte */
  r.colchonMinimoPosible = r.liquidoSinAmortizar - maxAmort; /* efectivo si amortizas todo lo posible */
  r.maxAmort = maxAmort;
  r.amortCuadrarPosible = r.amortCuadrar !== null && r.amortCuadrar >= -1 && r.amortCuadrar <= maxAmort + 1;
  r.hipotecaPequenaParaJulia = r.amortCuadrar !== null && r.amortCuadrar < -1;
  var objetivo = (p.colchonObjetivo !== null && p.colchonObjetivo !== undefined && p.colchonObjetivo >= 0) ? p.colchonObjetivo : null;
  /* Modos: automático (si compráis los dos, lo justo para que no haya donación; si compras solo o Julia
     no asume hipoteca, todo salvo tu colchón mínimo), un efectivo objetivo o un porcentaje */
  if (p.amortCuadra && !solo && r.amortCuadrar !== null) {
    r.amortModo = 'cuadra';
    r.amortizacion = Math.max(0, Math.min(maxAmort, r.amortCuadrar));
  } else if (p.amortCuadra) {
    r.amortModo = 'colchon';
    r.amortizacion = Math.max(0, Math.min(maxAmort, r.liquidoSinAmortizar - (p.colchonMin || 0)));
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
  r.efectivoPiso = r.caja - r.amortizacion; /* lo que te quedas del piso (negativo si no llega) */
  r.liquidoFinal = r.liquidoTrasCompra + r.efectivoPiso; /* tu efectivo final */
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
  r.colchonJuliaSiPagaObras = r.colchonJulia - r.obrasJulia;

  /* Cuotas */
  r.cuotaAlComprar = pmt(r.hipotecaAlComprar, p.tipo, p.plazo);
  r.cuotaMientrasVendeis = r.cuotaAlComprar + r.cuotaActualEf;
  r.cuotaFinal = pmt(r.hipotecaFinal, p.tipo, p.plazo);
  r.cuotaJulia = r.cuotaFinal * rep;
  r.cuotaTu = r.cuotaFinal - r.cuotaJulia;
  /* Reparto interno de la deuda desde el principio (pacto): Julia asume ya lo que le tocará al final; tú el
     resto, que es lo que amortizas con la venta. Así la amortización paga deuda tuya y no es donación. */
  r.deudaJuliaInicial = Math.min(r.hipotecaAlComprar, rep * r.hipotecaFinal);
  r.deudaTuInicial = r.hipotecaAlComprar - r.deudaJuliaInicial;
  r.cuotaPuenteJulia = r.hipotecaAlComprar > 0 ? r.cuotaAlComprar * r.deudaJuliaInicial / r.hipotecaAlComprar : 0;
  r.cuotaPuenteTu = r.cuotaMientrasVendeis - r.cuotaPuenteJulia;

  /* Comisión por amortizar */
  if (p.hipoteca === 'muface') {
    r.comisionTope = 0;
  } else {
    var libre = p.hipoteca === 'otro' ? 0 : 0.25 * r.hipotecaAlComprar;
    r.comisionTope = 0.02 * Math.max(0, r.amortizacion - libre);
  }

  /* Hacienda */
  r.importeObtenido = r.netoVenta; /* venta - hipoteca pendiente al vender - gastos de venta (confirmar con gestor) */
  r.parteTuya = r.totalCompra * (p.titularidad / 100);
  r.titularidadMinima = r.totalCompra > 0 ? r.importeObtenido / r.totalCompra : 0;
  r.ni100Cubre = r.titularidadMinima > 1;
  var denVenta = 1 - (p.honorariosVenta / 100) * iva;
  r.ventaMaxCubierta = denVenta > 0 ? (r.parteTuya + r.pendienteVenta + p.otrosVenta) / denVenta : 0;
  r.reinvierteTodo = r.parteTuya >= r.importeObtenido;
  r.sinReinvertir = Math.max(0, r.importeObtenido - r.parteTuya);
  r.plusvalia = p.venta - r.honorariosVenta - p.otrosVenta - p.valorAdquisicion;
  r.irpfSinExencion = irpfAhorro(r.plusvalia);
  /* Art. 38: la ganancia exenta es proporcional a lo reinvertido; tributa la parte no reinvertida */
  r.proporcionSinReinvertir = r.importeObtenido > 0 ? Math.min(1, r.sinReinvertir / r.importeObtenido) : 0;
  r.gananciaSujeta = Math.max(0, r.plusvalia) * r.proporcionSinReinvertir;
  r.irpfNoReinvertido = irpfAhorro(r.gananciaSujeta);
  r.juliaMaxReinvertir = Math.max(0, 1 - r.titularidadMinima); /* % máximo de Julia sin pagar IRPF */

  /* Ratios: si compras solo, sobre tus ingresos; si compráis los dos, sobre los de los dos */
  r.ingresosRef = bbva ? r.nominaRef : (solo ? (p.ingresosTu || 0) : (p.ingresos || 0));
  r.ratioMientrasVendeis = r.ingresosRef > 0 ? r.cuotaMientrasVendeis / r.ingresosRef : 0;
  r.ratioNueva = r.ingresosRef > 0 ? r.cuotaAlComprar / r.ingresosRef : 0;
  r.ratioFinal = r.ingresosRef > 0 ? r.cuotaFinal / r.ingresosRef : 0;
  /* Hipoteca máxima orientativa para no pasar del 30 % / 35 % mientras vendes (contando la actual si no la cancelas) */
  var f1 = pmt(1, p.tipo, p.plazo);
  r.hipMax30 = f1 > 0 ? Math.max(0, (0.30 * r.ingresosRef - r.cuotaActualEf) / f1) : 0;
  r.hipMax35 = f1 > 0 ? Math.max(0, (0.35 * r.ingresosRef - r.cuotaActualEf) / f1) : 0;
  r.honorariosTotales = r.honorariosCompra + r.honorariosVenta;

  /* Viabilidad con las condiciones del banco */
  r.endeudOk = r.cuotaMientrasVendeis <= r.limiteCuotas + 1;
  r.motivos = [];
  if (r.padresExcede) r.motivos.push('harían falta ' + Math.round(r.padresNecesario) + ' € de tus padres (máximo ' + Math.round(r.padresMax) + ' €)');
  else if (r.faltaEntrada > 1) r.motivos.push('faltan ' + Math.round(r.faltaEntrada) + ' € para la entrada');
  if (bbva && !r.endeudOk) r.motivos.push('las cuotas pasan de 1/3 de la nómina');
  if (r.faltaTrasVender > 1) r.motivos.push('el piso no cubre la devolución a tus padres');
  r.viable = r.motivos.length === 0;
  /* Préstamo tuyo a Julia (si tiene más porcentaje que lo que aporta) y tu posición neta */
  r.prestamoJulia = solo ? 0 : Math.max(0, r.regalo > 100 ? r.regalo : 0);
  r.tuDeudaFinal = solo ? r.hipotecaFinal : r.hipotecaFinal * (1 - rep);
  /* Lo que tienes menos lo que debes, tras vender: efectivo libre + lo que te debe Julia + tu parte de la casa (a coste de
     compra) − tu parte de la hipoteca − el IRPF de lo no reinvertido. Así los repartos con o sin préstamo se comparan bien. */
  r.tuParteCasa = r.totalCompra * (p.titularidad / 100);
  r.posicionNeta = r.liquidoFinal + r.prestamoJulia + r.tuParteCasa - r.tuDeudaFinal - r.irpfNoReinvertido;
  return r;
}

/* Opciones para pedir la hipoteca tú solo con los datos actuales (A a D) */
function opcionesSolo(p) {
  var base = Object.assign({}, p, { comprador: 'solo', hipotecaMax: false, hipotecaPedida: null, amortCuadra: true, colchonObjetivo: null });
  function con(extra) { return calcular(Object.assign({}, base, extra)); }
  var A = con({ cancelarActual: false, ahorros: base.ahorrosTotales });
  var B = con({ cancelarActual: false, ahorros: base.ahorrosTotales, obrasAntes: 0 });
  var cancelar = base.pendiente + (base.costeCancelar || 0);
  var C = con({ cancelarActual: true, ahorros: Math.max(0, base.ahorrosTotales - cancelar), obrasAntes: 0 });
  /* D: vendes el piso antes de escriturar. No hacen falta tus padres; pones lo que pase de tu colchón y la
     hipoteca cubre el resto de la compra y todas las obras. */
  var sinCancelar = con({ cancelarActual: false });
  var dHip = Math.max(0, sinCancelar.totalCompra + base.obras - Math.max(0, base.ahorrosTotales - (base.colchonMin || 0)) - sinCancelar.netoVenta);
  var dCuota = pmt(dHip, base.tipo, base.plazo);
  var D = { hipotecaAlComprar: dHip, cuotaMientrasVendeis: dCuota, ratioMientrasVendeis: base.ingresosTu > 0 ? dCuota / base.ingresosTu : 0,
    liquidoTrasCompra: Math.min(base.ahorrosTotales, base.colchonMin || 0), faltaEntrada: Math.max(0, dHip - sinCancelar.maxHipoteca), hipotecaFinal: dHip };
  return { A: A, B: B, C: C, D: D };
}

/* Escenarios con las condiciones de BBVA. Tú solo no amortizas al vender (el dinero queda libre); comprando los dos
   se amortiza lo justo para que no haya donación. La posición neta no cambia por amortizar más o menos. */
function escenarios(p, libre) {
  var b = Object.assign({}, p, { bbva: true, padresAuto: true, ahorrosAuto: true, hipotecaAuto: true, hipotecaMax: false, hipotecaPedida: null, colchonObjetivo: null });
  var solo = { comprador: 'solo', amortCuadra: false, amortPct: 0 };
  var dos = { comprador: 'dos', amortCuadra: true, cancelarActual: false };
  var L = libre === undefined ? p.titularidad : libre;
  var defs = [
    { id: 'solo', n: 'Tú solo, sin cancelar tu hipoteca', x: Object.assign({}, solo, { cancelarActual: false }) },
    { id: 'soloCancela', n: 'Tú solo, cancelando antes tu hipoteca', x: Object.assign({}, solo, { cancelarActual: true }) },
    { id: 'd75', n: '75/25, hipoteca conjunta', x: Object.assign({}, dos, { titularidad: 75 }) },
    { id: 'd76', n: '76/24, hipoteca conjunta', x: Object.assign({}, dos, { titularidad: 76 }) },
    { id: 'd50', n: '50/50, con préstamo tuyo a Julia', x: Object.assign({}, dos, { titularidad: 50 }) },
    { id: 'libre', n: L + '/' + (100 - L) + ', porcentaje libre', x: Object.assign({}, dos, { titularidad: L }) }
  ];
  return defs.map(function (d) { var q = Object.assign({}, b, d.x); return { id: d.id, n: d.n, x: d.x, r: calcular(q) }; });
}

/* IRPF de lo no reinvertido según el porcentaje (0-100) que tenga Julia */
function costeJulia(p, juliaPct) {
  var q = Object.assign({}, p, { comprador: 'dos', titularidad: 100 - juliaPct });
  var r = calcular(q);
  return { juliaPct: juliaPct, sinReinvertir: r.sinReinvertir, irpf: r.irpfNoReinvertido };
}

if (typeof module !== 'undefined') {
  module.exports = { pmt: pmt, irpfAhorro: irpfAhorro, calcular: calcular, costeJulia: costeJulia, opcionesSolo: opcionesSolo, escenarios: escenarios, DEFAULTS: DEFAULTS };
}
