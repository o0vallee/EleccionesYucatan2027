// build.js — mapa municipal Yucatán 2027 (@o0vallee). Independiente de Careo 27.
// Lee data/*.json, calcula careo vigente, tendencia, muestra, rangos de aprobación y rankings por casa,
// escribe data/derivados.json y lo inyecta en index.html entre /*DATA*/ y /*FIN DATA*/.
// Uso: node scripts/build.js [--hoy=AAAA-MM-DD] [--check]
// Reglas: doc 5 (Decisiones y estructura municipal), doc 4 (Regla de tendencia), doc 2 (Reglas heredadas).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const CASAS = D('casas.json'), MUNI = D('municipios.json').municipios, PREF = D('preferencia.json').municipios,
      APR = D('aprobacion.json').mediciones, BASE = D('base.json');
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const HOY = arg('hoy') || new Date().toISOString().slice(0, 10);
const MES_ACTUAL = HOY.slice(0, 7), INICIO_SERIE = '2026-11';
const r1 = x => Math.round(x * 10 + 1e-9) / 10;
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MESC = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const mesLargo = k => MES[+k.slice(5, 7) - 1], mesCorto = k => MESC[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4);
const prevMes = k => { const [y, m] = k.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const mesDe = p => String(p.f || p.pub).slice(0, 7);
const fTxt = p => { const d = s => +s.slice(8, 10) + ' ' + MESC[+s.slice(5, 7) - 1].toLowerCase();
  if (p.i && p.f && p.i !== p.f) return (p.i.slice(5, 7) === p.f.slice(5, 7) ? +p.i.slice(8, 10) : d(p.i)) + '–' + d(p.f);
  return p.f ? d(p.f) : (p.pub ? 'publ. ' + d(p.pub) : 'sin fecha'); };
const ERR = [], AVISO = [];
const casa = h => { const c = CASAS.casas[h]; if (!c) ERR.push('Casa sin estatus en casas.json: ' + h + ' (casa nueva: PREGUNTAR antes de cargar)'); return c || {}; };
const topada = p => casa(p.h).estatus === 'topada';

// ---------- Base estatal del n (para topadas) ----------
const TODAS = Object.entries(PREF).flatMap(([cve, ps]) => ps.map(p => ({ ...p, cve })));
function base(mes) {
  const f = BASE.n_prom_fijos[mes]; if (f) return { mes, n: f.n, k: f.k, tope: f.tope, fija: true, fuentes: f.fuentes || [] };
  const ps = TODAS.filter(p => mesDe(p) === mes && p.n > 0 && ['verificada', 'auditoria_pendiente'].includes(casa(p.h).estatus) && !casa(p.h).digital);
  if (!ps.length) return null;
  return { mes, n: Math.round(ps.reduce((a, p) => a + p.n, 0) / ps.length), k: ps.length, fija: false, fuentes: ps.map(p => p.id) };
}
const BASES = {};
function peso(p) {
  const c = casa(p.h);
  if (['verificada', 'auditoria_pendiente'].includes(c.estatus)) {
    if (!(p.n > 0)) { ERR.push(p.id + ': encuesta normal sin n publicado. PREGUNTAR peso (doc 5, dec. 3).'); return null; }
    return { w: p.n, tope: null };
  }
  if (c.estatus === 'topada') {
    const mp = prevMes(mesDe(p)), B = BASES[mp] !== undefined ? BASES[mp] : (BASES[mp] = base(mp));
    const tope = B ? (B.tope || Math.round(0.5 * B.n + 1e-9)) : CASAS.tope_fijo;
    if (B && !B.fija) AVISO.push(`Base de ${mesLargo(mp)} PROVISIONAL (n prom ${B.n}, ${B.k} enc.: ${B.fuentes.join(', ')}); tope ${tope}. Validar y congelar en base.json.`);
    return { w: p.nd > 0 ? Math.min(p.nd, tope) : tope, tope, base: B, fijoSinBase: !B };
  }
  ERR.push(p.id + ': casa con estatus ' + c.estatus + ' no puede entrar'); return null;
}

// ---------- Preferencia ----------
function principales(ps) { // regla 80: por partido, más casas y luego mayor promedio
  const by = {};
  for (const p of ps) for (const e of [...p.esc, ...(p.doc || [])]) for (const [nm, pa, v] of e.k) {
    const o = ((by[pa] = by[pa] || {})[nm] = by[pa][nm] || { casas: new Set(), vs: [] }); o.casas.add(p.h); o.vs.push(v); }
  const out = {};
  for (const [pa, c] of Object.entries(by)) out[pa] = Object.entries(c).sort((a, b) => b[1].casas.size - a[1].casas.size ||
    b[1].vs.reduce((x, y) => x + y, 0) / b[1].vs.length - a[1].vs.reduce((x, y) => x + y, 0) / a[1].vs.length)[0][0];
  return out;
}
function valoresTendencia(p) {
  const careoAll = {}, careoPrin = {};
  for (const e of [...p.esc, ...(p.doc || [])]) for (const [, pa, v] of e.k) (careoAll[pa] = careoAll[pa] || []).push(v);
  if (p.esc[0]) for (const [, pa, v] of p.esc[0].k) if (!(pa in careoPrin)) careoPrin[pa] = v;
  if (p.par && p.esc.length) { // lámina por partido Y careo: promedio simple, solo partidos de la lámina
    const out = {}; for (const [pa, v] of Object.entries(p.par)) out[pa] = careoAll[pa] ? r1((v + r1(careoAll[pa].reduce((a, b) => a + b, 0) / careoAll[pa].length)) / 2) : v; return { vals: out, tipo: 'careo y partido' };
  }
  if (p.par) return { vals: { ...p.par }, tipo: 'solo partido' };
  return { vals: careoPrin, tipo: 'solo careo' };
}
function prefMunicipio(cve) {
  const ps = (PREF[cve] || []).filter(p => p.estatus === 'entra' && mesDe(p) >= INICIO_SERIE && mesDe(p) <= MES_ACTUAL);
  if (!ps.length) return null;
  ps.forEach(p => { p._peso = peso(p); });
  const meses = [...new Set(ps.map(mesDe))].sort(), mes = meses[meses.length - 1];
  const cerrado = mes < MES_ACTUAL;
  // Careo vigente (mes mostrado)
  const pc = ps.filter(p => mesDe(p) === mes && p.esc.length).sort((a, b) => (b.f || '').localeCompare(a.f || ''));
  let careo = null;
  if (pc.length) {
    const prin = principales(pc);
    for (const p of pc) for (const [nm, pa] of p.esc[0].k) if (prin[pa] !== nm) ERR.push(`${p.id}: el escenario que entra lleva a ${nm} (${pa}), pero el principal por regla 80 es ${prin[pa]}`);
    const acc = {};
    for (const p of pc) for (const [nm, pa, v] of p.esc[0].k) { const k = nm + '|' + pa; (acc[k] = acc[k] || { nm, p: pa, a: [] }).a.push([v, p._peso.w]); }
    const cands = Object.values(acc).map(o => ({ nm: o.nm, p: o.p, v: r1(o.a.reduce((x, y) => x + y[0] * y[1], 0) / o.a.reduce((x, y) => x + y[1], 0)), k: o.a.length })).sort((a, b) => b.v - a.v);
    const rows = pc.map(p => ({ id: p.id, h: p.h, f: fTxt(p), n: p.nd, peso: p._peso.w, tope: p._peso.tope, lim: topada(p), aud: casa(p.h).estatus === 'auditoria_pendiente', w: !!casa(p.h).advertencia,
      vals: Object.fromEntries(p.esc[0].k.map(([nm, pa, v]) => [nm + '|' + pa, v])), esc: p.esc[0].l, doc: (p.doc || []).map(e => e.l + ': ' + e.k.map(([nm, , v]) => nm + ' ' + v).join(', ')) }));
    const prec = cands.map((c, i) => c.k === 1 ? `${i + 1}.º lugar (${c.nm})` : null).filter(Boolean);
    careo = { mes, cands, rows, k: pc.length,
      nota: 'Promedio ponderado por tamaño de muestra de los careos del mes en curso: ' + pc.length + (pc.length === 1 ? ' medición.' : ' mediciones.'),
      precaucion: prec.length ? `⚠ Precaución: ${prec.join(' y ')} ${prec.length === 1 ? 'depende' : 'dependen'} de una sola encuesta.` : null,
      empate: cands.length > 1 && cands[0].v - cands[1].v < 2.0 };
  }
  // Tendencia mensual por partido
  const meses_t = meses.map(m => {
    const pm = ps.filter(p => mesDe(p) === m), acc = {};
    const enc = pm.map(p => { const t = valoresTendencia(p); for (const [pa, v] of Object.entries(t.vals)) if (v != null) (acc[pa] = acc[pa] || []).push([v, p._peso.w]); return { h: p.h, tipo: t.tipo, peso: p._peso.w, lim: topada(p), w: !!casa(p.h).advertencia, vals: t.vals }; });
    const partidos = Object.entries(acc).map(([pa, a]) => ({ p: pa, v: r1(a.reduce((x, y) => x + y[0] * y[1], 0) / a.reduce((x, y) => x + y[1], 0)), k: a.length })).sort((a, b) => b.v - a.v);
    const need = partidos.length >= 3 && partidos[0].v - partidos[2].v < 10 ? 3 : 2;
    return { mes: m, lab: mesCorto(m), n_enc: pm.length, partidos, mostrar: partidos.slice(0, need).map(x => x.p), enc };
  });
  const tm = meses_t[meses_t.length - 1];
  // Muestra (solo encuestas del careo, como Careo desde el 24 nov 2026)
  const muestra = careo ? { m: mesCorto(mes), n: pc.filter(p => !topada(p)).reduce((a, p) => a + p.n, 0), k: pc.filter(p => !topada(p)).length, dig: pc.filter(topada).length } : null;
  // Relleno de la portada
  let relleno = null, lider = null, segundo = null, valor = null, empate = false;
  if (careo) { relleno = 'careo'; lider = careo.cands[0].p; segundo = careo.cands[1] && careo.cands[1].p; valor = careo.cands[0].v; empate = careo.empate; }
  else if (tm.partidos.length) { relleno = 'tendencia'; lider = tm.partidos[0].p; segundo = tm.partidos[1] && tm.partidos[1].p; valor = tm.partidos[0].v; empate = tm.partidos.length > 1 && tm.partidos[0].v - tm.partidos[1].v < 2.0; }
  const tprec = tm.n_enc === 1 ? `⚠ Precaución: el punto de ${mesLargo(tm.mes)} depende de una sola encuesta.` : null;
  const conflict = [...new Set(ps.filter(p => mesDe(p) === mes).map(p => p.h))].filter(h => casa(h).nota_conflicto).map(h => [h, casa(h).nota_conflicto]);
  return { mes, mesTxt: mesLargo(mes), cerrado, relleno, lider, segundo, valor, empate, careo, tendencia: { meses: meses_t, nota: 'Cada punto es el promedio ponderado por tamaño de muestra de las encuestas de ese mes (careos e intención de voto por partido). ' + tm.lab + ': ' + tm.n_enc + (tm.n_enc === 1 ? ' encuesta.' : ' encuestas.'), precaucion: tprec }, muestra, conflict,
    documentado: ps.filter(p => mesDe(p) === mes).flatMap(p => (p.internas || []).map(q => ({ h: p.h, l: q.l, k: q.k }))),
    excluidas: (PREF[cve] || []).filter(p => p.estatus !== 'entra').map(p => ({ h: p.h, f: fTxt(p), motivo: p.nt })) };
}

// ---------- Aprobación ----------
function aprMunicipio(cve) {
  const ms = APR.filter(a => a.cve === cve && a.mes <= MES_ACTUAL); if (!ms.length) return null;
  const mes = ms.map(a => a.mes).sort().pop(), act = ms.filter(a => a.mes === mes);
  const orden = { aprobacion: 0, escala: 1, satisfaccion: 2 };
  const filas = act.sort((a, b) => orden[a.metrica] - orden[b.metrica] || (b.f || '').localeCompare(a.f || '') || a.casa.localeCompare(b.casa)).map(a => {
    const c = casa(a.casa); return { casa: a.casa, metrica: a.metrica, txt: a.txt, valor: a.valor, f: a.f ? fTxt(a) : 'sin fecha', n: a.n ? 'n ' + a.n.toLocaleString('es-MX') + (a.n_txt ? ' (' + a.n_txt + ')' : '') : (a.n_txt ? 'n ' + a.n_txt : 'sin n'), metodo: a.metodo || 'sin método publicado', posicion: a.posicion, sin_ficha: !!a.sin_ficha, digital: !!c.digital, w: !!c.advertencia, aud: c.estatus === 'auditoria_pendiente' }; });
  const dir = act.filter(a => a.metrica === 'aprobacion');
  return { mes, mesTxt: mesLargo(mes), cerrado: mes < MES_ACTUAL, filas, rango: dir.length ? { min: Math.min(...dir.map(a => a.valor)), max: Math.max(...dir.map(a => a.valor)), k: dir.length, minTxt: dir.reduce((m, a) => a.valor < m.valor ? a : m).txt, maxTxt: dir.reduce((m, a) => a.valor > m.valor ? a : m).txt } : null };
}

// ---------- Ensamble ---------- (ranking: solo misma casa, mismo estudio y mismo mes)
const munis = MUNI.map(m => ({ ...m, pref: prefMunicipio(m.cve), apr: aprMunicipio(m.cve) }));
for (const m of munis) if ((m.pref || m.apr) && !m.ab) ERR.push(m.nombre + ': tiene datos y no tiene abreviatura');
const rank = {};
const mesesApr = [...new Set(APR.map(a => a.mes))].sort(), mesR = mesesApr[mesesApr.length - 1];
for (const [h, lst] of Object.entries(APR.filter(a => a.mes === mesR && a.metrica === 'aprobacion').reduce((o, a) => { const k = a.casa + (a.estudio ? ' · ' + a.estudio : ''); (o[k] = o[k] || []).push(a); return o; }, {})))
  if (lst.length >= 2) rank[h] = lst.sort((a, b) => b.valor - a.valor).map(a => ({ cve: a.cve, txt: a.txt, alcalde: a.alcalde, pos: a.posicion }));
const out = {
  generado: HOY, mes_actual: MES_ACTUAL, mes_actual_txt: mesLargo(MES_ACTUAL),
  municipios: munis.filter(m => m.pref || m.apr),
  sin_pref: munis.filter(m => !m.pref).map(m => m.nombre),
  sin_apr: munis.filter(m => !m.apr).map(m => m.nombre),
  total: munis.length, rank, mes_rank: mesR, mes_rank_txt: mesLargo(mesR),
  bases: Object.values(BASES).filter(Boolean)
};
fs.writeFileSync(path.join(ROOT, 'data', 'derivados.json'), JSON.stringify(out, null, 1));
const IX = path.join(ROOT, 'index.html'), html = fs.readFileSync(IX, 'utf8');
const re = /\/\*DATA\*\/[\s\S]*?\/\*FIN DATA\*\//;
if (!re.test(html)) ERR.push('index.html sin marcadores /*DATA*/ … /*FIN DATA*/');
else {
  const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), reA = /\/\*APP\*\/[\s\S]*?\/\*FIN APP\*\//;
  if (!reA.test(html)) ERR.push('index.html sin marcadores /*APP*/ … /*FIN APP*/');
  fs.writeFileSync(IX, html.replace(re, () => '/*DATA*/window.DATA=' + JSON.stringify(out).replace(/</g, '\\u003c') + ';/*FIN DATA*/').replace(reA, () => '/*APP*/\n' + app + '/*FIN APP*/'));
}
[...new Set(AVISO)].forEach(a => console.error('AVISO: ' + a));
ERR.forEach(e => console.error('ERROR: ' + e));
console.error(`OK ${out.municipios.length} municipios con datos; ${out.sin_pref.length} sin preferencia; ${out.sin_apr.length} sin aprobación. Mes actual ${MES_ACTUAL}.`);
if (ERR.length) process.exit(1);
