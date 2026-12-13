const { calcular, DEFAULTS, pmt, irpfAhorro } = require('./model.js');
let ok = true;
function check(nombre, got, esp, tol) {
  const pasa = Math.abs(got - esp) <= (tol === undefined ? 1 : tol);
  if (!pasa) { ok = false; }
  console.log(nombre + ': ' + Math.round(got) + ' (esp ' + esp + ')', pasa ? 'OK' : 'FALLA');
}
const base = () => JSON.parse(JSON.stringify(DEFAULTS));

check('pmt 316k 2,60 % 30 años', pmt(316000, 2.6, 30), 1265, 1);
check('IRPF de 109.000 €', irpfAhorro(109000), 23950, 10);

const r = calcular(base());
const [bbva, caixa] = r.bancos;
check('Total compra', r.comun.totalCompra, 440519);
check('A pagar al firmar, cancelando el piso', r.comun.necesario, 496519);
check('Sin IRPF por la venta comprando al 100 %', r.comun.irpfVenta, 0);
check('BBVA: hipoteca máxima por endeudamiento (1/3 de 2.929)', bbva.maxHipoteca, 240715, 5);
check('BBVA: padres', bbva.padres, 155804, 5);
check('CaixaBank: hipoteca ofrecida', caixa.hipoteca, 317000);
check('CaixaBank: padres', caixa.padres, 79519, 5);
check('CaixaBank: cuota', caixa.cuota, 1244, 2);

// Sin cancelar, BBVA cuenta la cuota del piso y la hipoteca máxima baja
const p2 = base(); p2.cancelar = false;
const r2 = calcular(p2);
check('BBVA sin cancelar: hipoteca máxima', r2.bancos[0].maxHipoteca, 154423, 50);
check('BBVA sin cancelar: padres pasa del máximo', r2.bancos[0].padresExcede ? 1 : 0, 1, 0);

// Modo «tus padres hasta su máximo»: la hipoteca es lo justo
const p3 = base(); p3.modo = 'min';
const r3 = calcular(p3);
check('Modo min: CaixaBank pide lo justo', r3.bancos[1].hipoteca, 496519 - 100000 - 170000, 5);
check('Modo min: padres al máximo', r3.bancos[1].padres, 170000, 1);

// Seguro: si el del banco es más caro que el propio, conviene quitarlo si la bonificación cuesta menos
const p4 = base(); p4.seguroPropio = 150; p4.bancos[1].seguroVinc = 600;
const r4 = calcular(p4);
check('Seguro caro: se quita al año 4', r4.bancos[1].quitarSeguro ? 1 : 0, 1, 0);

// Si no se cancela y se vende con hipoteca pendiente, se reinvierte menos; comprando al 100 % sigue exento
check('Sin cancelar: sigue exento', r2.comun.irpfVenta, 0);

// Obras después de vender: se pagan con la venta y se amortiza menos
const p5 = base(); p5.obras = 150000; p5.amortPct = 100;
const r5 = calcular(p5);
const p5b = base(); p5b.amortPct = 100;
const caixa100 = calcular(p5b).bancos[1];
check('Obras 150.000: CaixaBank amortiza 150.000 menos', r5.bancos[1].amortizado, caixa100.amortizado - 150000, 1);
check('Obras 150.000: el colchón no se toca', r5.bancos[1].efectivoTrasVender, 0, 1);

// Por defecto: ni obras ni amortización; todo lo que sobra queda en efectivo
check('Por defecto: obras 0', DEFAULTS.obras, 0, 0);
check('Por defecto: amortización 0 %', DEFAULTS.amortPct, 0, 0);
check('Por defecto: CaixaBank no amortiza', caixa.amortizado, 0, 0);
check('Por defecto: CaixaBank se queda todo en efectivo', caixa.efectivoTrasVender, caixa.libreTrasObras, 1);
check('Por defecto: BBVA no amortiza', bbva.amortizado, 0, 0);
const p6 = base(); p6.obras = 300000; p6.colchon = 20000; p6.ahorros = 120000;
const r6 = calcular(p6);
check('Obras 300.000 con BBVA: falta para las obras', r6.bancos[0].faltaObras, 300000 - (378951 - r6.bancos[0].padres), 5);
check('Obras 300.000 con BBVA: colchón bajo', r6.bancos[0].colchonBajo ? 1 : 0, 1, 0);

// Amortizando la mitad, el resto queda en efectivo
const p7 = base(); p7.amortPct = 50;
const r7 = calcular(p7);
check('Amortizar 50 %: CaixaBank se queda la mitad en efectivo', r7.bancos[1].efectivoTrasVender, r7.bancos[1].libreTrasObras / 2, 1);
check('Dinero libre CaixaBank tras vender', r7.bancos[1].libreTrasObras, 378951 - 79519, 5);

console.log(ok ? 'TODO OK' : 'HAY FALLOS');
if (!ok) { process.exit(1); }
