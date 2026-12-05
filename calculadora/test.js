const { calcular, DEFAULTS: DEF, pmt, irpfAhorro, costeJulia } = require('./model.js');
// Los tests antiguos parten de los valores previos: hipoteca automática y datos de entonces
const DEFAULTS = Object.assign({}, DEF, { hipotecaMax: false, amortPct: 100, precio: 400000, obras: 50000, venta: 370000 });
const base = Object.assign({}, DEFAULTS, { obrasAntes: 0, otrosVenta: 3000 });
function caso(precio, obras, extra) {
  const r = calcular(Object.assign({}, base, { precio, obras }, extra || {}));
  return r;
}
const k = (x) => Math.round(x / 100) / 10;
const esperado = [
  [420000, 50000, 118.4, 475],
  [420000, 100000, 168.4, 675],
  [400000, 50000, 96.3, 385],
  [400000, 100000, 146.3, 585],
  [380000, 50000, 74.1, 300],
  [380000, 100000, 124.1, 495]
];
let ok = true;
for (const [pr, ob, finalK, cuota] of esperado) {
  const r = caso(pr, ob);
  const gotK = k(r.hipotecaFinal);
  const gotC = Math.round(r.cuotaFinal / 5) * 5;
  const pass = Math.abs(gotK - finalK) < 0.3 && Math.abs(gotC - cuota) <= 10;
  if (!pass) ok = false;
  console.log(pr / 1000 + 'k obras ' + ob / 1000 + 'k -> final ' + gotK + 'k (esp ' + finalK + 'k), cuota ' + gotC + ' (esp ' + cuota + ')', pass ? 'OK' : 'FALLA');
}
// Puntos sueltos
console.log('pmt 336k 2.60% 30a =', pmt(336000, 2.6, 30).toFixed(2), '(esp ~1345)');
console.log('pmt 336k 2.75% 30a =', pmt(336000, 2.75, 30).toFixed(2), '(esp 1371.69)');
console.log('IRPF 109k =', Math.round(irpfAhorro(109000)), '(esp ~24k)');
const d = calcular(DEFAULTS);
console.log('Defaults: M0', Math.round(d.hipotecaAlComprar), 'final', Math.round(d.hipotecaFinal), 'cuota puente', Math.round(d.cuotaMientrasVendeis), 'liquido final', Math.round(d.liquidoFinal));
console.log('Defaults: importe a reinvertir', Math.round(d.importeObtenido), 'venta max cubierta', Math.round(d.ventaMaxCubierta), 'parte tuya', Math.round(d.parteTuya), 'reinvierte', d.reinvierteTodo);
const c350 = calcular(Object.assign({}, DEFAULTS, { precio: 350000 }));
console.log('350k: reinvierte todo?', c350.reinvierteTodo, 'sin reinvertir', Math.round(c350.sinReinvertir));
const cap = calcular(Object.assign({}, DEFAULTS, { precio: 420000, obras: 100000, obrasAntes: 100000 }));
console.log('420k, 100k obras antes: M0', Math.round(cap.hipotecaAlComprar), 'falta entrada', Math.round(cap.faltaEntrada), 'liquido tras compra', Math.round(cap.liquidoTrasCompra), 'final', Math.round(cap.hipotecaFinal), 'liquido final', Math.round(cap.liquidoFinal));
// Casos nuevos
const n1 = calcular(Object.assign({}, DEFAULTS, { precio: 380000, obras: 100000, obrasAntes: 0, venta: 400000, ahorros: 19897 }));
const ex = (n, v, tol, txt) => { const p = Math.abs(n - v) <= tol; if (!p) ok = false; console.log(txt, Math.round(n), '(esp', v + ')', p ? 'OK' : 'FALLA'); };
ex(n1.importeObtenido, 327804, 5, 'Importe a reinvertir con otrosVenta 4100:');
ex(n1.aportTu + n1.juliaAporta, n1.totalCompra, 1, 'Tú + Julia = coste de la compra (sin obras):');
const n2 = calcular(Object.assign({}, DEFAULTS, { precio: 440000, obras: 75000, obrasAntes: 0, venta: 370000, ahorros: 38386, amortPct: 0 }));
ex(n2.hipotecaAlComprar, 352000, 5, 'Hipoteca al comprar 440k:');
ex(n2.liquidoFinal, 230322, 5, 'Líquido sin amortizar (otros 4100):');
const n3 = calcular(Object.assign({}, DEFAULTS, { precio: 440000, tasacion: 420000 }));
ex(n3.maxHipoteca, 336000, 1, 'Máximo con tasación 420k:');
ex(calcular(Object.assign({}, DEFAULTS, { venta: 500000 })).netoVenta, 500000 - 56000 - 500000 * 0.025 * 1.21 - 4100, 1, 'Venta 500k neto:');
const c0 = calcular(Object.assign({}, DEFAULTS, { precio: 400000, obras: 75000, venta: 400000, titularidad: 80, amortPct: 0 }));
ex(c0.liquidoSinAmortizar, 227800, 5, 'Efectivo máximo sin amortizar (400k/400k, obras 75k):');
const c1 = calcular(Object.assign({}, DEFAULTS, { precio: 400000, obras: 75000, venta: 400000, titularidad: 80, colchonObjetivo: 100000 }));
ex(c1.liquidoFinal, 100000, 5, 'Colchón objetivo 100.000:');
ex(c1.amortizacion, 127800, 5, 'Amortización para ese colchón:');
const c2 = calcular(Object.assign({}, DEFAULTS, { precio: 400000, obras: 75000, venta: 400000, titularidad: 80, colchonObjetivo: 300000 }));
ex(c2.liquidoFinal, 227800, 5, 'Colchón inalcanzable queda en el máximo:');
if (c2.colchonObjetivoAlcanzable) { ok = false; console.log('FALLA alcanzable'); }

// --- Reparto con Julia, hipoteca máxima, IRPF proporcional (valores acordados) ---
const A = Object.assign({}, DEF, { precio: 395000, venta: 395000, obras: 75000, obrasAntes: 30000, titularidad: 75, hipotecaMax: true, efectivoJulia: 0, repartoHip: 50, amortPct: 0 });
const a0 = calcular(A);
ex(a0.hipotecaAlComprar, 316000, 1, 'Hipoteca máxima (80 % de 395.000):');
ex(a0.hipotecaDeMas, 316000 - a0.hipotecaAutomatica, 1, 'Hipoteca de más = máximo menos la necesaria:');
ex(a0.totalCompra, 395000 + 35550 + 395000 * 0.015 * 1.21 + 2800, 1, 'Coste total de la compra:');
ex(a0.juliaDebida, 0.25 * a0.totalCompra, 1, 'Julia debería aportar el 25 %:');
ex(a0.amortCuadrar, 316000 - 2 * 0.25 * a0.totalCompra, 1, 'Amortización que cuadra (Julia sin efectivo, hipoteca 50/50):');
ex(a0.titularidadMinima * 100, 73.3, 0.1, 'Titularidad mínima para reinvertir:');
ex(a0.irpfNoReinvertido, 0, 0.5, 'Con 75/25 no hay IRPF:');
ex(a0.obrasJulia, 18750, 0.5, 'Obras de Julia a prorrata (25 % de 75.000):');
const a1 = calcular(Object.assign({}, A, { efectivoJulia: 25000 }));
ex(a1.amortCuadrar, 316000 - 2 * (0.25 * a1.totalCompra - 25000), 1, 'Amortización que cuadra con 25.000 de Julia:');
const sinCash = calcular(Object.assign({}, A, { hipotecaMax: false }));
ex(sinCash.hipotecaDeMas, 0, 0.5, 'Sin pedir el máximo no hay hipoteca de más:');
ex(a0.liquidoTrasCompra - sinCash.liquidoTrasCompra, a0.hipotecaDeMas, 1, 'La hipoteca de más queda como efectivo:');
// Aplicando la amortización que cuadra, no hay donación
const maxA = Math.max(0, Math.min(a0.caja, a0.hipotecaAlComprar));
const cuadrado = calcular(Object.assign({}, A, { amortPct: a0.amortCuadrar / maxA * 100 }));
ex(cuadrado.regalo, 0, 5, 'Con esa amortización la donación implícita es 0:');
ex(cuadrado.juliaPct * 100, 25, 0.01, 'Julia aporta el 25 %:');
ex(cuadrado.cuotaJulia * 2, cuadrado.cuotaFinal, 0.5, 'Cuota a medias:');
// Sin amortizar y 50/50: Julia aportaría 158.000 y tiene 25 % -> Julia aporta de más
ex(a0.regalo, a0.juliaDebida - 158000, 1, 'Sin amortizar Julia aporta de más:');
// IRPF proporcional: Julia 30 % (coste a mano 1.107 €)
const c30 = costeJulia(A, 30);
ex(c30.irpf, 1107, 2, 'IRPF con Julia al 30 %:');
ex(costeJulia(A, 26).irpf, 0, 0.5, 'Julia 26 % sigue sin IRPF:');
// Los dos casos de hipoteca elegida a mano
const man = calcular(Object.assign({}, A, { hipotecaMax: false, hipotecaPedida: 300000 }));
ex(man.hipotecaAlComprar, 300000, 1, 'Hipoteca pedida a mano:');
const tope = calcular(Object.assign({}, A, { hipotecaMax: false, hipotecaPedida: 500000 }));
ex(tope.hipotecaAlComprar, 316000, 1, 'La pedida no pasa del máximo del banco:');
console.log(ok ? 'TODO OK' : 'HAY FALLOS');
process.exit(ok ? 0 : 1);
