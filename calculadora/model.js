/* Calculadora BBVA vs CaixaBank: compra de la casa de Foios a nombre de Alberto y venta del piso de Buen Orden.
   Modelo puro: sin DOM, para poder probarlo con node (test.js). */

/* Cuota mensual de un préstamo francés */
function pmt(capital, tipoAnual, años) {
  var n = Math.round(años * 12);
  if (capital <= 0 || n <= 0) { return 0; }
  var r = tipoAnual / 100 / 12;
  if (r === 0) { return capital / n; }
  return capital * r / (1 - Math.pow(1 + r, -n));
}

/* IRPF de la base del ahorro (19-21-23-27-30 %) */
function irpfAhorro(ganancia) {
  var tramos = [[6000, 0.19], [44000, 0.21], [150000, 0.23], [100000, 0.27], [Infinity, 0.30]];
  var resto = Math.max(0, ganancia), total = 0;
  for (var k = 0; k < tramos.length && resto > 0; k++) {
    var parte = Math.min(resto, tramos[k][0]);
    total += parte * tramos[k][1];
    resto -= parte;
  }
  return total;
}

var RETENCION_AHORRO = 0.19; /* lo que se queda Hacienda de bienvenidas y remuneraciones */

var DEFAULTS = {
  /* Compra */
  precio: 395000,
  tasacion: 0, /* 0 = igual al precio */
  itp: 9,
  honorariosCompra: 1.5, /* % + IVA */
  iva: 21,
  gastosCompra: 2800, /* notaría, registro y tasación */
  ltv: 80,
  plazo: 30,
  /* Tu dinero */
  ahorros: 100000,
  colchon: 0,
  padresMax: 170000,
  modo: 'max', /* 'max': la mayor hipoteca posible y tus padres lo que falte; 'min': tus padres hasta su máximo y la hipoteca lo justo */
  /* Piso actual */
  pendiente: 56000,
  cuotaActual: 350,
  cancelar: true, /* cancelar la hipoteca del piso antes de comprar */
  costeCancelar: 0,
  venta: 395000,
  honorariosVenta: 2.5, /* % + IVA */
  otrosVenta: 4100, /* plusvalía municipal y otros */
  valorAdquisicion: 250000, /* compra del piso con gastos */
  mesesVenta: 12, /* meses desde la escritura hasta cobrar la venta */
  obras: 0, /* obras que pagas después de vender el piso, con lo que cobras */
  amortPct: 0, /* parte de lo que sobra tras las obras que amortizas; el resto se queda en efectivo (por defecto no se amortiza) */
  seguroPropio: 0, /* lo que te costaría el seguro de hogar por tu cuenta (€/año) */
  bancos: [
    { nombre: 'BBVA', tipo: 2.7, nomina: 2929, limite: 100 / 3, oferta: 0,
      seguroVinc: 0, añosVinc: 0, bonifSeguro: 0, bienvenida: 850, extraAnual: 0 },
    { nombre: 'CaixaBank', tipo: 2.45, nomina: 3417, limite: 37, oferta: 317000,
      seguroVinc: 0, añosVinc: 4, bonifSeguro: 0.15, bienvenida: 0, extraAnual: 250 }
  ]
};

/* Datos comunes a los dos bancos: compra, venta del piso y reinversión */
function comun(p) {
  var r = {};
  var iva = 1 + p.iva / 100;
  r.itp = p.precio * p.itp / 100;
  r.honorariosCompra = p.precio * p.honorariosCompra / 100 * iva;
  r.totalCompra = p.precio + r.itp + r.honorariosCompra + p.gastosCompra;
  r.cancelacion = p.cancelar ? p.pendiente + (p.costeCancelar || 0) : 0;
  r.necesario = r.totalCompra + r.cancelacion; /* lo que hay que pagar el día de la escritura */
  r.baseLTV = p.tasacion > 0 ? Math.min(p.precio, p.tasacion) : p.precio;
  r.maxLTV = r.baseLTV * p.ltv / 100;
  r.ahorrosPuestos = Math.max(0, p.ahorros - p.colchon);
  r.cuotaPiso = p.cancelar ? 0 : p.cuotaActual;

  /* Venta del piso */
  r.honorariosVenta = p.venta * p.honorariosVenta / 100 * iva;
  r.gastosVenta = r.honorariosVenta + p.otrosVenta;
  r.pendienteVenta = p.cancelar ? 0 : p.pendiente;
  r.netoVenta = p.venta - r.gastosVenta - r.pendienteVenta; /* lo que cobras */
  /* Exención por reinversión: se reinvierte lo obtenido menos el préstamo pendiente; compras al 100 % */
  r.ganancia = Math.max(0, p.venta - r.gastosVenta - p.valorAdquisicion);
  r.aReinvertir = r.netoVenta;
  r.reinvertido = r.totalCompra;
  r.exentoPct = r.aReinvertir > 0 ? Math.min(1, r.reinvertido / r.aReinvertir) : 1;
  r.gananciaSujeta = r.ganancia * (1 - r.exentoPct);
  r.irpfVenta = irpfAhorro(r.gananciaSujeta);
  r.irpfSinExencion = irpfAhorro(r.ganancia);
  return r;
}

/* Evolución mes a mes: devuelve intereses acumulados por mes y el saldo, con amortización al vender
   (reduciendo cuota) y, si se quita el seguro al acabar el mínimo, el tipo sube desde ese mes */
function simular(capital, b, p, amortizar, quitarSeguro) {
  var n = p.plazo * 12;
  var tipo = b.tipo;
  var saldo = capital;
  var cuota = pmt(saldo, tipo, p.plazo);
  var interesesMes = [], seguroMes = [], saldoMes = [];
  var amortizado = 0, saldoAntes = 0, cuotaTras = cuota;
  var mesQuita = b.añosVinc > 0 ? b.añosVinc * 12 : null;
  for (var m = 1; m <= n; m++) {
    if (quitarSeguro && mesQuita !== null && m === mesQuita + 1 && saldo > 0) {
      tipo = b.tipo + b.bonifSeguro;
      cuota = pmt(saldo, tipo, (n - m + 1) / 12);
    }
    var i = saldo * tipo / 100 / 12;
    var amort = Math.min(saldo, cuota - i);
    saldo -= amort;
    if (m === p.mesesVenta) {
      saldoAntes = saldo;
      amortizado = Math.min(saldo, Math.max(0, amortizar));
      saldo -= amortizado;
      cuota = pmt(saldo, tipo, (n - m) / 12);
      cuotaTras = cuota;
    }
    interesesMes.push(i);
    /* Seguro de hogar: el del banco mientras sea obligatorio (o si lo mantienes), si no el tuyo */
    var conVinc = b.añosVinc > 0 && (m <= b.añosVinc * 12 || !quitarSeguro);
    seguroMes.push((conVinc ? b.seguroVinc : p.seguroPropio) / 12);
    saldoMes.push(saldo);
  }
  return { intereses: interesesMes, seguro: seguroMes, saldo: saldoMes, saldoAntes: saldoAntes, amortizado: amortizado, cuotaTras: cuotaTras };
}

function costeHasta(sim, b, meses) {
  var c = 0;
  for (var m = 0; m < meses && m < sim.intereses.length; m++) { c += sim.intereses[m] + sim.seguro[m]; }
  var extras = (b.bienvenida + b.extraAnual * meses / 12) * (1 - RETENCION_AHORRO);
  return c - extras;
}

var HORIZONTES = [12, 60, 120, 360];

function calcularBanco(p, c, b) {
  var r = { nombre: b.nombre };
  var f = pmt(1, b.tipo, p.plazo);
  r.limiteCuotas = b.nomina * b.limite / 100;
  r.maxEndeud = f > 0 ? Math.max(0, (r.limiteCuotas - c.cuotaPiso) / f) : 0;
  if (b.oferta > 0) { r.maxHipoteca = b.oferta; r.tope = 'oferta'; }
  else if (r.maxEndeud < c.maxLTV) { r.maxHipoteca = r.maxEndeud; r.tope = 'endeudamiento'; }
  else { r.maxHipoteca = c.maxLTV; r.tope = '80 %'; }

  /* Reparto: hipoteca, tus ahorros (salvo el colchón) y tus padres */
  var falta = c.necesario - c.ahorrosPuestos;
  if (p.modo === 'min') {
    r.hipoteca = Math.min(r.maxHipoteca, Math.max(0, falta - p.padresMax));
  } else {
    r.hipoteca = Math.min(r.maxHipoteca, Math.max(0, falta));
  }
  r.padres = Math.max(0, falta - r.hipoteca);
  r.padresExcede = r.padres > p.padresMax + 0.5;
  r.viable = !r.padresExcede;
  r.cuota = pmt(r.hipoteca, b.tipo, p.plazo);
  r.cuotaTotal = r.cuota + c.cuotaPiso;
  r.endeudPct = b.nomina > 0 ? r.cuotaTotal / b.nomina : 0;
  r.colchonTrasCompra = p.colchon;

  /* Al vender: devuelves a tus padres, pagas el IRPF, pagas las obras y amortizas el resto */
  var cobro = c.netoVenta - c.irpfVenta - r.padres;
  r.libreTrasObras = Math.max(0, cobro - (p.obras || 0)); /* lo que sobra tras devolver a tus padres, el IRPF y las obras */
  r.obrasPagadas = Math.min(p.obras || 0, Math.max(0, cobro));
  var amortizable = r.libreTrasObras * (p.amortPct === undefined ? 100 : p.amortPct) / 100;
  r.cobroLibre = cobro;
  r.faltaParaPadres = cobro < 0 ? -cobro : 0;
  /* Si lo que cobras no llega para las obras, la diferencia sale de tu colchón */
  r.faltaObras = Math.max(0, (p.obras || 0) - Math.max(0, cobro));

  /* Seguro: mantenerlo o quitarlo al acabar el mínimo; se elige lo más barato a 30 años */
  var mant = simular(r.hipoteca, b, p, amortizable, false);
  var quita = b.añosVinc > 0 ? simular(r.hipoteca, b, p, amortizable, true) : null;
  var n = p.plazo * 12;
  r.quitarSeguro = !!quita && costeHasta(quita, b, n) < costeHasta(mant, b, n);
  var sim = r.quitarSeguro ? quita : mant;
  r.ahorroQuitar = quita ? costeHasta(mant, b, n) - costeHasta(quita, b, n) : 0;
  r.saldoAlVender = sim.saldoAntes;
  r.amortizado = sim.amortizado;
  r.saldoTrasVender = sim.saldoAntes - sim.amortizado;
  r.cuotaTrasVender = sim.cuotaTras;
  r.efectivoTrasVender = Math.max(0, cobro) - Math.min(p.obras || 0, Math.max(0, cobro)) - sim.amortizado + p.colchon - r.faltaObras;
  r.colchonBajo = r.efectivoTrasVender < p.colchon - 0.5;
  r.costes = HORIZONTES.map(function (h) { return costeHasta(sim, b, h); });
  r.extrasNetos = (b.bienvenida + b.extraAnual) * (1 - RETENCION_AHORRO);
  return r;
}

function calcular(p) {
  var c = comun(p);
  var bancos = p.bancos.map(function (b) { return calcularBanco(p, c, b); });
  return { comun: c, bancos: bancos, horizontes: HORIZONTES };
}

if (typeof module !== 'undefined') {
  module.exports = { pmt: pmt, irpfAhorro: irpfAhorro, calcular: calcular, DEFAULTS: DEFAULTS, HORIZONTES: HORIZONTES };
}
