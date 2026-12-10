const { calcular, DEFAULTS: DEFN, pmt, irpfAhorro, costeJulia, escenarios } = require('./model.js');
// Los tests de antes usan los supuestos anteriores a BBVA (sin tope por endeudamiento, padres y ahorros a mano, 2,60 %)
const LEGACY = { bbva: false, tipo: 2.6, obras: 75000, obrasAntes: 30000, ahorros: 75000, padres: 100000, colchonMin: 25000, hipotecaMax: true };
const DEF = Object.assign({}, DEFN, LEGACY);
// Los tests antiguos parten de los valores previos: hipoteca automática, amortización por porcentaje,
// una sola bolsa de ahorros de 145.000 con 100.000 puestos y los datos de entonces
const DEFAULTS = Object.assign({}, DEF, { hipotecaMax: false, amortCuadra: false, amortPct: 100, precio: 400000, obras: 50000, venta: 370000, ahorros: 100000, ahorrosTotales: 145000 });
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
const A = Object.assign({}, DEF, { precio: 395000, venta: 395000, obras: 75000, obrasAntes: 30000, titularidad: 75, hipotecaMax: true, efectivoJulia: 0, repartoHip: 50, amortCuadra: false, amortPct: 0 });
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

// --- Ahorros separados y amortización que cuadra (valores acordados: tú pones 75.000 de 100.000, Julia 0 de 25.000) ---
const v = calcular(DEF);
const compra = 395000 + 35550 + 395000 * 0.015 * 1.21 + 2800; // 440.519,25
const ahora = compra + 30000;
ex(v.disponible, 175000, 0.5, 'Efectivo que entra (75.000 + 100.000 de tus padres):');
ex(v.hipotecaNecesaria, ahora - 175000, 0.5, 'Hipoteca necesaria:');
ex(v.sobraPrestamo, 316000 - (ahora - 175000), 0.5, 'Sobra de la hipoteca máxima:');
ex(v.liquidoTrasCompra, 25000 + v.sobraPrestamo, 0.5, 'Tu colchón tras la compra (25.000 + sobrante):');
ex(v.colchonJulia, 25000, 0.5, 'Colchón de Julia:');
ex(v.tasacionMinima, (ahora - 175000) / 0.8, 0.5, 'Tasación mínima para que llegue la entrada:');
if (v.amortModo !== 'cuadra') { ok = false; console.log('FALLA modo por defecto', v.amortModo); }
ex(v.amortizacion, 316000 - 2 * 0.25 * compra, 0.5, 'Amortización aplicada = la que cuadra:');
ex(v.regalo, 0, 0.5, 'Sin donación con los valores acordados:');
ex(v.juliaPct * 100, 25, 0.001, 'Julia aporta el 25 %:');
ex(v.liquidoFinal, v.liquidoTrasCompra + v.caja - v.amortizacion, 0.5, 'Tu colchón final:');
// El fallo de antes: con un 54 % fijo, vender por 425.000 creaba una donación de unos 8.000
const v425 = calcular(Object.assign({}, DEF, { venta: 425000 }));
ex(v425.regalo, 0, 0.5, 'Venta 425.000: sigue sin donación:');
ex(v425.irpfNoReinvertido, 1921, 2, 'Venta 425.000 con 75/25: IRPF de lo no reinvertido:');
ex(v425.titularidadMinima * 100, 79.9, 0.1, 'Venta 425.000: titularidad mínima:');
// Julia pone 25.000
const vj = calcular(Object.assign({}, DEF, { efectivoJulia: 25000 }));
ex(vj.colchonJulia, 0, 0.5, 'Julia pone 25.000: su colchón queda a 0:');
ex(vj.liquidoTrasCompra, v.liquidoTrasCompra + 25000, 0.5, 'Su dinero queda como sobrante en tu colchón:');
ex(vj.amortizacion, 316000 - 2 * (0.25 * compra - 25000), 0.5, 'Amortización que cuadra con 25.000 de Julia:');
ex(vj.regalo, 0, 0.5, 'Y sin donación:');
// Tasación baja: 360.000 -> falta entrada y sale de tu colchón
const vt = calcular(Object.assign({}, DEF, { tasacion: 360000 }));
ex(vt.maxHipoteca, 288000, 0.5, 'Tasación 360.000: hipoteca máxima:');
ex(vt.faltaEntrada, ahora - 175000 - 288000, 0.5, 'Falta de entrada:');
ex(vt.liquidoTrasCompra, 25000 - vt.faltaEntrada, 0.5, 'Sale de tu colchón:');
// Sin reparto de hipoteca no hay amortización que cuadre: amortiza todo salvo tu colchón (antes saltaba al 54 % sin avisar)
const vr = calcular(Object.assign({}, DEF, { repartoHip: 0, amortPct: 100 }));
if (vr.amortModo !== 'colchon') { ok = false; console.log('FALLA modo sin reparto', vr.amortModo); }
ex(vr.amortizacion, vr.maxAmort, 0.5, 'Sin reparto: amortiza todo lo del piso (el sobrante de hipoteca queda en tu colchón):');
// Con un efectivo objetivo y la casilla desmarcada manda el objetivo
const vo = calcular(Object.assign({}, DEF, { amortCuadra: false, colchonObjetivo: 100000 }));
ex(vo.liquidoFinal, 100000, 0.5, 'Tu efectivo objetivo 100.000:');

// --- Compro yo solo ---
const { opcionesSolo } = require('./model.js');
const S = Object.assign({}, DEF, { comprador: 'solo', hipotecaMax: false, hipotecaPedida: null });
const s75 = calcular(S);
ex(s75.titularidad, 100, 0, 'Solo: titularidad 100 %:');
ex(s75.hipotecaAlComprar, ahora - 175000, 0.5, 'Solo: hipoteca = la necesaria (pones 75.000):');
ex(s75.ratioMientrasVendeis * 100, (pmt(ahora - 175000, 2.6, 30) + 350) / 3500 * 100, 0.01, 'Solo: % sobre tus 3.500 €:');
if (s75.amortModo !== 'colchon') { ok = false; console.log('FALLA modo solo', s75.amortModo); }
ex(s75.liquidoFinal, 25000, 0.5, 'Solo: amortizas todo salvo tu colchón:');
ex(s75.hipotecaFinal, compra + 75000 - 75000 - 322951.25, 1, 'Solo: hipoteca final = compra + obras - lo tuyo - neto del piso:');
ex(s75.colchonJulia, 25000, 0.5, 'Solo: Julia no pone nada:');
const sJ = calcular(Object.assign({}, S, { efectivoJulia: 20000, titularidad: 60, repartoHip: 50 }));
ex(sJ.efectivoJulia + sJ.repartoHip, 0, 0, 'Solo: ignora el efectivo y la hipoteca de Julia del otro modo:');
if (!s75.reinvierteTodo) { ok = false; console.log('FALLA solo reinversión'); }
const f1 = pmt(1, 2.6, 30);
ex(s75.hipMax35, (0.35 * 3500 - 350) / f1, 1, 'Solo: hipoteca máxima al 35 % contando la actual:');
// Opciones A-D
const o = opcionesSolo(S);
ex(o.A.hipotecaAlComprar, ahora - 200000, 0.5, 'A: pones 100.000, obras antes:');
ex(o.B.hipotecaAlComprar, compra - 200000, 0.5, 'B: obras después:');
ex(o.C.hipotecaAlComprar, compra - (100000 - 56000 - 600) - 100000, 0.5, 'C: cancelas la actual (con 600 de gastos):');
ex(o.C.cuotaMientrasVendeis, pmt(o.C.hipotecaAlComprar, 2.6, 30), 0.01, 'C: sin cuota de la hipoteca actual:');
ex(o.D.hipotecaAlComprar, compra + 75000 - 75000 - 322951.25, 1, 'D: vendes antes (incluye todas las obras):');
ex(o.A.hipotecaFinal, o.B.hipotecaFinal, 0.5, 'A y B acaban igual:');
ex(o.C.hipotecaFinal - o.A.hipotecaFinal, 600, 0.5, 'C acaba igual salvo el coste de cancelar:');
// Cancelar la hipoteca actual comprando los dos: sube el importe a reinvertir
const cc = calcular(Object.assign({}, DEF, { cancelarActual: true }));
ex(cc.importeObtenido, 395000 - 11948.75 - 4100, 0.5, 'Cancelar ya: importe a reinvertir sin restar hipoteca:');
if (cc.reinvierteTodo) { ok = false; console.log('FALLA: con 75 % y cancelando debería no cubrir'); }
ex(cc.cuotaMientrasVendeis, cc.cuotaAlComprar, 0.01, 'Cancelar ya: sin cuota actual mientras vendes:');
ex(cc.liquidoTrasCompra, v.liquidoTrasCompra - 56600, 0.5, 'Cancelar ya: sale de tu colchón:');
// Fallos que encontró Gemini
ex(pmt(100000, 2.6, 0), 0, 0, 'Plazo 0 no da infinito:');
const tb = calcular(Object.assign({}, DEF, { tasacion: 260000 }));
if (!tb.hipotecaPequenaParaJulia || tb.amortCuadrarPosible) { ok = false; console.log('FALLA hipoteca pequeña para Julia', tb.amortCuadrar); }
if (!(tb.regalo > 100)) { ok = false; console.log('FALLA: con hipoteca pequeña debería haber donación', tb.regalo); }
const alto = calcular(Object.assign({}, DEF, { precio: 340000, venta: 500000 }));
if (!alto.ni100Cubre) { ok = false; console.log('FALLA ni100Cubre'); }
// Pacto: deuda inicial de Julia = su parte final, y su cuota puente = su cuota final
ex(v.deudaJuliaInicial, 0.25 * compra, 0.5, 'Pacto: Julia asume desde el principio el 25 % del coste:');
ex(v.cuotaPuenteJulia, v.cuotaJulia, 0.5, 'Pacto: su cuota mientras vendéis = su cuota final:');
ex(v.colchonJuliaSiPagaObras, 25000 - 18750, 0.5, 'Colchón de Julia si te devuelve sus obras:');

// --- Condiciones de BBVA (diciembre 2026): 2,70 % a 30 años, cuotas ≤ 1/3 de 2.950 €, padres hasta 170.000, colchón 0, sin obras ---
const B = Object.assign({}, DEFN);
const fB = pmt(1, 2.7, 30);
const sb = calcular(Object.assign({}, B, { comprador: 'solo', cancelarActual: false }));
ex(sb.maxHipoteca, (2950 / 3 - 350) / fB, 1, 'BBVA solo sin cancelar: hipoteca máxima (~156.000):');
ex(sb.hipotecaAlComprar, sb.maxHipoteca, 1, 'Se pide el máximo porque no llega:');
ex(sb.padresNecesario, compra - 100000 - sb.maxHipoteca, 1, 'Padres necesarios (~184.400):');
if (sb.viable || !sb.padresExcede) { ok = false; console.log('FALLA: solo sin cancelar no debería ser viable'); }
ex(sb.cuotaMientrasVendeis, 2950 / 3, 1, 'Las cuotas llegan justo a 1/3:');
const sc = calcular(Object.assign({}, B, { comprador: 'solo', cancelarActual: true }));
ex(sc.maxHipoteca, (2950 / 3) / fB, 1, 'BBVA solo cancelando: hipoteca máxima (~242.400):');
ex(sc.ahorros, 100000 - 56000 - 600, 0.5, 'Cancelando pones lo que queda de tus ahorros:');
ex(sc.padresNecesario, compra - (100000 - 56600) - sc.maxHipoteca, 1, 'Padres necesarios cancelando (~154.700):');
if (!sc.viable) { ok = false; console.log('FALLA: cancelando debería ser viable', sc.motivos); }
ex(sc.importeObtenido, 395000 - 11948.75 - 4100, 0.5, 'Cancelando, la hipoteca no se resta en la reinversión:');
const E = escenarios(B, 70);
const byId = id => E.find(e => e.id === id).r;
const e75 = byId('d75'), e50 = byId('d50'), e76 = byId('d76');
ex(e75.maxHipoteca, 316000, 1, 'Los dos: manda el 80 % (316.000):');
ex(e75.regalo, 0, 0.5, '75/25 sin donación:');
ex(e75.prestamoJulia, 0, 0.5, '75/25 sin préstamo a Julia:');
ex(e50.prestamoJulia, 0.5 * compra - 0.5 * 316000, 1, '50/50: préstamo a Julia = su mitad menos su mitad de la hipoteca:');
ex(e75.posicionNeta - e50.posicionNeta, e50.irpfNoReinvertido - e75.irpfNoReinvertido, 1, 'La posición neta solo difiere por el IRPF:');
ex(e76.irpfNoReinvertido, 0, 0.5, '76/24 sin IRPF:');
const mueve = calcular(Object.assign({}, B, { comprador: 'solo', cancelarActual: true, amortCuadra: false, amortPct: 50 }));
ex(mueve.posicionNeta, sc.posicionNeta, 1, 'Amortizar más o menos no cambia la posición neta:');
const tope2 = calcular(Object.assign({}, B, { padresMax: 200000, comprador: 'solo' }));
if (!tope2.viable) { ok = false; console.log('FALLA: con 200.000 de tope debería ser viable', tope2.motivos); }
// Caso del 10/12: pones tus 100.000 a mano y cancelas antes -> no se pueden poner 100.000 en la compra
const u = calcular(Object.assign({}, B, { comprador: 'solo', cancelarActual: true, ahorrosAuto: false, ahorros: 100000, padresMax: 185000, amortCuadra: false, amortPct: 0 }));
ex(u.ahorros, 100000 - 56600, 0.5, 'Cancelando, en la compra solo van 43.400:');
ex(u.padres, sc.padresNecesario, 1, 'Y tus padres ponen lo mismo que en el escenario:');
ex(u.liquidoTrasCompra, 0, 0.5, 'Sin colchón negativo:');
const u2 = calcular(Object.assign({}, B, { comprador: 'solo', padresMax: 185000 }));
if (!u2.viable) { ok = false; console.log('FALLA: con 185.000 sin cancelar debería ser viable', u2.motivos); }
console.log(ok ? 'TODO OK' : 'HAY FALLOS');
process.exit(ok ? 0 : 1);
