/* Mi Balance: pantallas y guardado. Los datos se guardan solo en este dispositivo (local.js). */
{
const $ = s => document.querySelector(s), main = $('#main'), hoja = $('#hoja'), aviso = $('#aviso');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const eu = (c, s) => `<span class="eu ${s ? (c > 0 ? 'pos' : c < 0 ? 'neg' : '') : ''}">${C.eur(c, s)}</span>`;
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('mb-' + k)) ?? d; } catch { return d; } };
const pon = (k, v) => { try { localStorage.setItem('mb-' + k, JSON.stringify(v)); } catch { } };
const PAL = ['#00a05a', '#0a5cff', '#e6261f', '#d13f9b', '#ffb400', '#8a5a2b', '#00a3b4', '#ff7a1a', '#7bbf2a', '#8a8f98', '#6b4ee6', '#b3123f'];
const CATS = 'Comida Ocio Entreno Estética Estudio Cosas Trabajo Regalo Salud Líquido'.split(' ').map((n, i) => ({ n, c: PAL[i] }));
const DEF = { cats: CATS, lug: [], presup: {}, plant: [], rec: true, recH: 21, cuadre: null, noRep: [], ventas: 'Wallapop' };
const MET = ['Efectivo', 'Bizum', 'Tarjeta'];
const S = { movs: [], deudas: [], fijos: [], metas: [], cfg: DEF, view: 'inicio', ok: false, q: {}, max: 80, per: { t: 'mes', ref: C.hoy() }, cal: C.hoy(), dia: null };
let db = null, F = null, L = [], sucio = false, tAviso;
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>';

// ---------- avisos y guardado ----------
const dice = (t, undo) => {
  clearTimeout(tAviso); (hoja.open ? hoja : document.body).append(aviso);
  aviso.innerHTML = `<span>${esc(t)}</span>`; aviso.hidden = false;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = () => { aviso.hidden = true; undo(); }; aviso.append(b); }
  tAviso = setTimeout(() => aviso.hidden = true, undo ? 8000 : 4500);
};
const espera = ms => new Promise(r => setTimeout(r, ms));
const FALLO = { quota_exceeded: 'No queda espacio para guardar más.', local: 'El navegador no ha podido guardar. Comprueba que queda espacio en el móvil.' };
async function guarda(fn, txt, undo) {
  if (!db) { dice('No se puede guardar en este navegador.'); return false; }
  for (let i = 0; ; i++) try {
    const r = await Promise.race([fn().then(() => 1), espera(20000).then(() => 2)]);
    if (r === 2) { dice('Aún no se ha confirmado el guardado. No cierres la aplicación.'); return false; }
    if (txt) dice(txt, undo); return true;
  } catch (e) {
    if (i < 3 && (e?.code === 'unavailable' || e?.code === 'resource_exhausted')) { await espera(700 * (i + 1) + Math.random() * 400); continue; }
    dice(FALLO[e?.code] || 'No se ha podido guardar. Inténtalo otra vez.'); return false;
  }
}
const limpio = m => { const o = {}; for (const k in m) if (k !== 'id' && m[k] !== '' && m[k] != null && m[k] !== false) o[k] = m[k]; return o; };
const pone = (col, id, m) => db.doc(col + '/' + id).set(limpio(m));
const quita = (col, id) => db.doc(col + '/' + id).delete();
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const cfg = p => !S.cfgOk ? (dice('Tus ajustes aún se están cargando. Prueba en un momento.'), Promise.resolve(false)) : guarda(() => db.doc('cfg/main').set(JSON.parse(JSON.stringify({ ...S.cfg, ...p }))));
async function varios(lista, fn) { let i = 0, mal = 0; await Promise.all([1, 2, 3, 4].map(async () => { while (i < lista.length) { const x = lista[i++]; if (!await guarda(() => fn(x))) mal++; } })); return mal; }

// ---------- instalar y copias ----------
let inst = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; pinta(); });
addEventListener('appinstalled', () => { inst = null; pinta(); });
const instalar = () => inst ? '<section class="banda"><span><b>Ponla en tu pantalla</b><br>Se abrirá como una aplicación, también sin internet.</span><button class="b2" data-a="instala">Instalar</button></section>' : '';
const puedeEnviar = (() => { try { return navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }) && matchMedia('(pointer:coarse)').matches; } catch { return false; } })();
const avisoCopia = () => { const u = lee('copia'), hoy = C.hoy(); if (!lee('uso')) pon('uso', hoy); const d = C.dif(u || lee('uso', hoy), hoy); return d >= 14 ? `<section class="banda"><span><b>${u ? `Llevas ${d} días sin guardar una copia` : 'Aún no has guardado ninguna copia'}</b><br>Tus datos solo están en este dispositivo.</span><button class="b2" data-a="${puedeEnviar ? 'envia' : 'copia'}">Guardar copia</button></section>` : ''; };
const textoCopia = () => JSON.stringify({ app: 'mi-balance', v: 1, fecha: C.hoy(), docs: db.todo() });
const hecha = () => { pon('copia', C.hoy()); pinta(true); };
function leeCopia(t) {
  let j; try { j = JSON.parse(t); } catch { return null; } if (j?.app !== 'mi-balance' || typeof j.docs !== 'object') return null;
  const o = {}, nu = Number.isSafeInteger, col = /^#[0-9a-f]{6}$/i;
  for (const [p, x] of Object.entries(j.docs)) {
    if (!x || typeof x !== 'object') return null;
    if (p === 'cfg/main') { if (!Array.isArray(x.cats) || !Array.isArray(x.lug)) return null; x.cats.forEach(c => { if (!col.test(c.c)) c.c = '#8a8f98'; }); }
    else if (/^mov\/[\w.~:@+-]+$/.test(p)) { if (!C.valida(x.f) || !C.TIPOS[x.t] || !nu(x.c)) return null; }
    else if (/^(deudas|fijos|metas)\/[\w.~:@+-]+$/.test(p)) { if (!nu(x.c)) return null; } else return null;
    o[p] = x;
  }
  return { fecha: C.valida(j.fecha) ? j.fecha : C.hoy(), docs: o };
}
function restaura(r) {
  const de = c => Object.entries(r.docs).filter(x => x[0].startsWith(c + '/')).map(([p, x]) => ({ id: p, ...x })), m = de('mov'), s = C.saldo(C.libro(m, de('deudas')));
  pide('Abrir copia', [], async () => { const antes = db.todo(); if (!await guarda(() => db.sustituye(r.docs))) return 'No se ha podido abrir la copia.'; navigator.storage?.persist?.(); pon('copia', r.fecha); cierra(); ir('inicio'); dice('Copia abierta', Object.keys(antes).length ? () => guarda(() => db.sustituye(antes), 'Deshecho') : null); }, { b: 'Abrir', vivo: () => `<ul class="lis"><li><span>Copia del</span><b>${C.dma(r.fecha)}</b></li><li><span>Movimientos</span><b>${m.length}</b></li><li><span>Saldo</span>${eu(s)}</li></ul>${S.movs.length ? `<p class="ojo">Sustituirá los ${S.movs.length} movimientos que tienes ahora y todo lo demás.</p>` : ''}` });
}

// ---------- datos derivados ----------
const cats = () => { const o = S.cfg.cats.map(x => ({ ...x })), s = new Set(o.map(x => x.n)); for (const m of S.movs) if (m.k && !s.has(m.k)) { s.add(m.k); o.push({ n: m.k, c: PAL[o.length % PAL.length] }); } return o; };
const lugs = () => { const o = S.cfg.lug.map(x => ({ ...x })), s = new Set(o.map(x => x.n)); for (const m of S.movs) if (m.l && !s.has(m.l)) { s.add(m.l); o.push({ n: m.l }); } return o; };
const usos = (campo, t) => { const u = {}; for (const m of S.movs) if (m[campo] && (!t || m.t === t)) u[m[campo]] = (u[m[campo]] || 0) + 1; return u; };
const color = k => (cats().find(x => x.n === k) || {}).c || 'var(--mut)';
const colMov = m => m.t === 'ingreso' ? 'var(--verde)' : m.t === 'gasto' ? color(m.k) : 'var(--mut)';
const eventos = () => [...new Set(S.movs.map(m => m.e).filter(Boolean))];
const calc = () => {
  const hoy = C.hoy(), saldo = C.saldo(L), ap = S.metas.reduce((s, m) => s + (m.ap || 0), 0), libre = saldo - ap, fin = C.finMes(hoy), quedan = C.dif(hoy, fin) + 1;
  const pend = C.pendientes(S.fijos, S.movs, fin), pc = pend.reduce((s, p) => s + p.x.c, 0), r = C.ritmo(L, hoy);
  return { hoy, saldo, ap, libre, fin, quedan, pend, pc, r, alDia: Math.floor((libre - pc) / quedan), prev: libre - pc - r.dia * (quedan - 1), dura: C.dura(libre, r.dia, C.pendientes(S.fijos, S.movs, C.mas(hoy, 730)), hoy) };
};

// ---------- piezas ----------
const filaMov = m => `<button class="mov" data-a="${m.de ? 'deuda' : 'mov'}" data-v="${esc(m.de || m.id)}" style="--c:${colMov(m)}"><i></i><span><span>${esc(m.d || C.TIPOS[m.t])}</span><small>${esc([m.t === 'gasto' ? m.k || 'Sin categoría' : m.t === 'traspaso' ? `${m.m} a ${m.m2}` : C.TIPOS[m.t], m.l, m.t === 'traspaso' ? '' : m.m, m.e, m.x ? 'extraordinario' : ''].filter(Boolean).join(' · '))}</small></span><b>${m.t === 'traspaso' ? eu(m.tc) : eu(m.c, 1)}</b></button>`;
const porDias = (ms, hoy) => { let h = '', d = ''; for (const m of ms) { if (m.f !== d) { if (d) h += '</div>'; d = m.f; const g = ms.reduce((s, x) => x.f === d && x.t === 'gasto' ? s - x.c : s, 0); h += `<div class="dia"><span>${C.diaTxt(d, hoy)}</span>${g ? `<small>${eu(g)} gastados</small>` : ''}</div><div class="rut">`; } h += filaMov(m); } return h + (d ? '</div>' : ''); };
const barras = (o, act, col, prev) => { const v = C.orden(o), mx = v[0]?.[1] || 1, tot = v.reduce((s, x) => s + x[1], 0); return v.map(([k, c]) => { const p = prev ? c - (prev[k] || 0) : 0; return `<button class="br" data-a="ver" data-k="${act}" data-v="${esc(k)}" style="--c:${col(k)}"><div><span>${esc(k)}</span><span><b>${eu(c)}</b> <small>${C.pct(c / tot * 100)}</small></span></div><u><s style="width:${Math.max(0, c / mx * 100)}%"></s></u>${prev ? `<small>${p ? `${eu(Math.abs(p))} ${p > 0 ? 'más' : 'menos'} que antes` : 'Igual que antes'}</small>` : ''}</button>`; }).join('') || '<p class="mut">Nada en estas fechas.</p>'; };
const vacio = () => `<section><h2>Aún no hay movimientos</h2><p class="mut" style="margin:8px 0 16px">Si tienes una copia de Mi Balance o un CSV, ábrelo aquí. Si empiezas de cero, usa el botón +.</p><button class="b" data-a="csv">Abrir copia o CSV</button></section>${instalar()}`;

// ---------- pantallas ----------
const V = {
  inicio() {
    if (!S.movs.length) return vacio();
    const k = calc(), r = C.resumen(L, C.iniMes(k.hoy), k.fin), q = C.cuentas(L, S.cfg.cuadre), rev = C.revisar(S.movs).size;
    const ahora = k.pend.filter(p => p.f <= C.mas(k.hoy, 3)), notas = C.notas(L, k.hoy, S.cfg.presup), pre = Object.entries(S.cfg.presup).filter(x => x[1] > 0);
    const apunta = S.cfg.rec && new Date().getHours() >= S.cfg.recH && lee('nada') !== k.hoy && !S.movs.some(m => C.est(m) && (m.f === k.hoy || (m.ts && C.hoy(new Date(m.ts)) === k.hoy)));
    return `<section><p class="mut">Tienes</p><h1 class="saldo">${eu(k.saldo)}</h1>
      ${q ? `<p>${eu(q.ef)} en efectivo · ${eu(q.ba)} en el banco${q.resto ? ` · ${eu(q.resto)} sin repartir` : ''}</p>` : `<button class="lk" data-a="cuadrar">Indicar cuánto es efectivo y cuánto banco</button>`}
      ${k.ap ? `<p class="mut">${eu(k.ap)} apartados para metas</p>` : ''}
      <svg class="linea" id="g-hero" role="img" aria-label="Evolución del saldo en los últimos 60 días"></svg><p class="mut" id="g-hero-c">Tu saldo en los últimos 60 días</p>
      <div class="kp"><div><small>Entra este mes</small><b class="pos">${eu(r.ing)}</b></div><div><small>Sale este mes</small><b class="neg">${eu(r.gas)}</b></div><div><small>Diferencia</small><b>${eu(r.ing - r.gas, 1)}</b></div></div></section>
      <section class="g2"><button class="b" data-a="nuevo" data-v="gasto">Gasto</button><button class="b2" data-a="nuevo" data-v="ingreso">Ingreso</button></section>
      ${instalar()}${avisoCopia()}
      ${apunta ? `<section class="banda"><b>Hoy no has apuntado nada</b><span class="fila"><button class="b2" data-a="nuevo">Apuntar</button><button data-a="nada" style="min-height:44px;font-weight:600">Hoy nada</button></span></section>` : ''}
      <section class="dos"><div><h3>Puedes gastar al día</h3><p class="clave">${k.alDia < 0 ? '0,00\u00a0€' : eu(k.alDia)}</p><p class="mut">${k.alDia < 0 ? `Te faltan ${eu(k.pc - k.libre)} para los pagos fijos de este mes.` : `Hasta el ${+k.fin.slice(8)} de ${C.MES[+k.fin.slice(5, 7) - 1]}, sin contar ingresos nuevos.`}</p></div>
        <div class="dos" style="grid-template-columns:1fr;align-content:end"><form id="rap" class="fila" style="flex-wrap:nowrap"><input id="rap-i" aria-label="Entrada rápida" placeholder="12,50 supermercado ayer" autocomplete="off" enterkeyhint="go"><button class="b2">Apuntar</button></form><button class="b2" data-a="permitir">¿Me lo puedo permitir?</button></div></section>
      ${S.cfg.plant.length ? `<section><div class="cab"><h2>Un toque</h2></div><div class="fila">${S.cfg.plant.map((p, i) => `<button class="ficha" data-a="plant" data-v="${i}"><span class="pt" style="--c:${color(p.k)}"></span>${esc(p.d)} ${eu(p.c)}</button>`).join('')}</div></section>` : ''}
      ${ahora.length ? `<section><div class="cab"><h2>Pagos por confirmar</h2></div><ul class="lis">${ahora.map(p => filaFijo(p, k.hoy)).join('')}</ul></section>` : ''}
      ${notas.length ? `<section><h2>Este mes</h2><ul class="lis notas" style="margin-top:8px">${notas.map(t => `<li><span class="${/\d/.test(t) ? 'eu' : ''}" style="white-space:normal">${esc(t)}</span></li>`).join('')}</ul></section>` : ''}
      ${pre.length ? `<section><div class="cab"><h2>Límites del mes</h2></div>${pre.map(([n, l]) => barraLim(n, l, r.cat[n] || 0)).join('')}</section>` : ''}
      ${rev ? `<section class="cab" style="margin:0"><span><h3>${rev} ${rev === 1 ? 'movimiento' : 'movimientos'} por revisar</h3></span><button class="b2" data-a="ver" data-k="rev" data-v="1">Revisar</button></section>` : ''}
      <section><div class="cab"><h2>Últimos movimientos</h2><button class="lk" data-a="ir" data-v="movs">Ver todos</button></div>${porDias(L.slice(0, 5), k.hoy)}</section>`;
  },
  movs() {
    return `<section><div class="cab"><h2>Movimientos</h2><button class="b2" id="fil-b" data-a="filtros" aria-expanded="false">Filtros</button></div>
      <input id="q-txt" type="search" placeholder="Buscar supermercado, gasolina…" aria-label="Buscar" value="${esc(S.q.txt || '')}">
      <div id="fil" hidden style="margin-top:12px"></div></section><div id="lista"></div>`;
  },
  analisis() {
    if (!S.movs.length) return vacio();
    const hoy = C.hoy(), P = S.per, p = C.periodo(P.t, P.ref, hoy, L, P.a, P.b), r = C.resumen(L, p.a, p.fin, P.sx), hay = p.pa && L.length && L[L.length - 1].f <= p.pb, pr = hay ? C.resumen(L, p.pa, p.pb, P.sx) : null;
    const s = C.semana(r, p.a, p.fin), ms = Object.entries(r.mes).sort((a, b) => a[0] < b[0] ? 1 : -1), mx = Math.max(1, ...ms.flatMap(x => [x[1].i, x[1].g])), d = pr ? r.gas - pr.gas : 0;
    const v = new RegExp(C.norm(S.cfg.ventas || '~').replace(/[^a-z0-9 ]/g, '.')), vt = {}; for (const m of L) if (C.est(m) && m.f >= p.a && m.f <= p.fin && v.test(C.norm(m.d))) vt[m.f.slice(0, 7)] = (vt[m.f.slice(0, 7)] || 0) + m.c;
    const vtot = Object.values(vt).reduce((a, b) => a + b, 0), ext = C.extra(S.movs), dias = C.dif(p.a, p.fin) + 1;
    return `<section><div class="fila" role="group" aria-label="Periodo">${[['mes', 'Mes'], ['tri', '3 meses'], ['curso', 'Curso'], ['todo', 'Todo'], ['rango', 'Fechas']].map(x => `<button class="ficha" data-a="per" data-v="${x[0]}" aria-pressed="${P.t === x[0]}">${x[1]}</button>`).join('')}</div>
      ${P.t === 'rango' ? `<div class="g2" style="margin-top:12px"><label>Desde<input type="date" id="r-a" value="${p.a}"></label><label>Hasta<input type="date" id="r-b" value="${p.b}"></label></div>` : ''}
      <div class="cab" style="margin:16px 0 0"><h3>${esc(p.t.replace(/^./, x => x.toUpperCase()))}</h3>${/mes|tri|curso/.test(P.t) ? `<span class="fila"><button class="b2" data-a="mueve" data-v="-1">Anterior</button><button class="b2" data-a="mueve" data-v="1" ${p.b >= hoy ? 'disabled style="opacity:.4"' : ''}>Siguiente</button></span>` : ''}</div>
      <p class="clave" style="margin-top:14px">Gastas ${eu(r.gas)} y te entran ${eu(r.ing)}</p>
      <p class="mut" style="margin-top:8px">${pr ? `${d ? `Son ${eu(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} de gasto que` : 'Mismo gasto que'} en ${p.curso ? 'los mismos días del' : 'el'} periodo anterior. ` : ''}Media de ${eu(Math.round(r.gas / dias))} al día.</p>
      <label class="ck" style="margin-top:8px"><input type="checkbox" id="sx" ${P.sx ? 'checked' : ''}>No contar gastos extraordinarios</label></section>
      ${ext.length ? `<section class="banda"><span><b>${ext.length} ${ext.length === 1 ? 'gasto se sale' : 'gastos se salen'} de lo normal</b><br>Si los marcas como extraordinarios, tus medias serán más reales.</span><button class="b2" data-a="extras">Verlos</button></section>` : ''}
      <section><h2>Cómo ha ido tu saldo</h2><svg class="graf" id="g-saldo" role="img" aria-label="Evolución del saldo" style="margin-top:14px"></svg><p class="mut" id="g-saldo-c">Toca la línea para ver cada día</p></section>
      <section class="cols"><div><h2>En qué se va</h2>${barras(r.cat, 'k', color, pr?.cat)}</div>
      <div style="display:grid;gap:34px;align-content:start"><div><h2>De dónde viene</h2>${barras(r.ori, 'ori', () => 'var(--verde)')}</div><div><h2>Dónde gastas</h2>${barras(r.lug, 'l', () => 'var(--azul)')}</div></div></section>
      ${ms.length > 1 ? `<section><h2>Mes a mes</h2><div style="margin-top:8px">${ms.map(([k, x]) => `<div class="mm"><b>${C.mesCorto(k + '-01')}</b><div><p><s style="width:${x.i / mx * 100}%;background:var(--verde)"></s><span class="pos">${eu(x.i)}</span></p><p><s style="width:${x.g / mx * 100}%;background:var(--rojo)"></s><span class="neg">${eu(x.g)}</span></p></div></div>`).join('')}</div><p class="mut">Verde, lo que entra. Rojo, lo que sale.</p></section>` : ''}
      <section class="cols"><div><h2>Tu semana</h2><div class="kp" style="grid-template-columns:1fr 1fr"><div><small>De lunes a jueves</small><b>${eu(s.lj)}</b><small>al día</small></div><div><small>De viernes a domingo</small><b>${eu(s.vd)}</b><small>al día</small></div></div></div>
      <div><h2>Gastos de menos de 5 €</h2><p class="clave" style="margin-top:12px">${eu(ms.reduce((t, x) => t + x[1].p, 0))}</p>${ms.length > 1 ? ms.map(([k, x]) => `<div class="cab" style="margin:4px 0"><span>${C.mesCorto(k + '-01')}</span>${eu(x.p)}</div>`).join('') : ''}</div></section>
      <section><h2>Qué días gastas más</h2><div class="scroll" id="calor" style="margin-top:14px" tabindex="0" aria-label="Gasto por día">${calor(r.dia, p.a, p.fin)}</div><p class="mut" style="margin-top:8px">Más rojo, más gasto.</p></section>
      <section class="cols"><div><h2>Los gastos más grandes</h2><div class="rut">${r.gastos.slice().sort((a, b) => a.c - b.c).slice(0, 10).map(m => filaMov({ ...m, l: C.dma(m.f) })).join('')}</div></div>
      ${vtot ? `<div><h2>Ventas de ${esc(S.cfg.ventas)}</h2><p class="clave" style="margin-top:12px">${eu(vtot, 1)}</p><p class="mut">Lo vendido menos lo que gastas en destacar.</p>${Object.entries(vt).sort().reverse().map(([k, c]) => `<div class="cab" style="margin:4px 0"><span>${C.mesCorto(k + '-01')}</span>${eu(c, 1)}</div>`).join('')}</div>` : ''}</section>
      <section><button class="b2" data-a="pdf">Descargar este resumen en PDF</button></section>`;
  },
  plan() {
    const k = calc(), rep = C.repetidos(S.movs, S.fijos, S.cfg.noRep), D = k.dura, mes = C.resumen(L, C.iniMes(k.hoy), k.fin), ev = {}, evn = {};
    for (const m of S.movs) if (m.e && m.t === 'gasto') { ev[m.e] = (ev[m.e] || 0) - m.c; (evn[m.e] = evn[m.e] || {})[m.k || 'Sin categoría'] = (evn[m.e][m.k || 'Sin categoría'] || 0) - m.c; }
    const abiertas = S.deudas.filter(d => !d.s), md = abiertas.filter(d => d.c > 0).reduce((s, d) => s + d.c, 0), yo = -abiertas.filter(d => d.c < 0).reduce((s, d) => s + d.c, 0);
    return `<section><h2>Tu dinero te dura</h2><p class="clave" style="margin-top:8px">${!D ? 'Más de dos años' : D.ya || D.f === k.hoy ? 'Solo hoy' : `Hasta el ${+D.f.slice(8)} de ${C.MES[+D.f.slice(5, 7) - 1]}${D.f.slice(0, 4) === k.hoy.slice(0, 4) ? '' : ' de ' + D.f.slice(0, 4)}`}</p>
      <p class="mut" style="margin-top:6px">A tu ritmo de ${eu(k.r.dia)} al día y sin ingresos nuevos.</p>
      <details><summary>Ver el cálculo</summary><div><ul class="lis"><li><span>Saldo</span>${eu(k.saldo)}</li>${k.ap ? `<li><span>Apartado para metas</span>${eu(-k.ap)}</li>` : ''}<li><span>Pagos fijos hasta fin de mes</span>${eu(-k.pc)}</li><li><span>Gasto de los últimos ${k.r.dias} días, sin extraordinarios ni fijos</span>${eu(k.r.total)}</li><li><span>Días que quedan de mes, con hoy</span><b>${k.quedan}</b></li><li><span>Puedes gastar al día</span>${eu(Math.max(0, k.alDia))}</li><li><span>Saldo a fin de mes si sigues igual</span>${eu(k.prev, 1)}</li></ul></div></details>
      <button class="b" data-a="permitir" style="margin-top:8px">¿Me lo puedo permitir?</button></section>
      <section><div class="cab"><h2>Pagos fijos</h2><button class="b2" data-a="fijo">Añadir</button></div>
      ${k.pend.length ? `<ul class="lis">${k.pend.map(p => filaFijo(p, k.hoy)).join('')}</ul>` : ''}
      ${S.fijos.length ? `<p class="mut" style="margin-top:12px">Todos</p><ul class="lis">${S.fijos.map(x => `<li><button class="t" data-a="fijo" data-v="${esc(x.id)}" style="min-height:44px">${esc(x.d)}<small>${C.PASO[x.cada]}${x.baja ? ' · en pausa' : ''}</small></button>${eu(x.c)}</li>`).join('')}</ul>` : `<p class="mut">Apunta lo que pagas siempre y te lo recordaré al abrir la aplicación cuando toque.</p>`}
      ${rep.length ? `<p class="mut" style="margin-top:14px">Parecen repetirse</p><ul class="lis">${rep.map(x => `<li><span class="t">${esc(x.m.d)}<small>${x.n} veces, la última el ${C.dma(x.m.f)}</small></span>${eu(-x.m.c)}<span class="fila"><button class="b2" data-a="rep" data-v="${esc(x.m.id)}">Añadir</button><button class="lk" data-a="norep" data-v="${esc(x.k)}">No</button></span></li>`).join('')}</ul>` : ''}</section>
      <section><div class="cab"><h2>${esc(C.mesTxt(S.cal).replace(/^./, x => x.toUpperCase()))}</h2><span class="fila"><button class="b2" data-a="cal" data-v="-1" aria-label="Mes anterior">Anterior</button><button class="b2" data-a="cal" data-v="1" aria-label="Mes siguiente">Siguiente</button></span></div>${calendario(k.hoy)}</section>
      <section><div class="cab"><h2>Límites por categoría</h2><button class="b2" data-a="limite">Poner límite</button></div>${Object.entries(S.cfg.presup).filter(x => x[1] > 0).map(([n, l]) => barraLim(n, l, mes.cat[n] || 0)).join('') || '<p class="mut">Pon un máximo al mes para una categoría y verás cuánto te queda.</p>'}</section>
      <section><div class="cab"><h2>Metas de ahorro</h2><button class="b2" data-a="meta">Añadir</button></div>${S.metas.map(m => { const f = Math.max(0, m.c - (m.ap || 0)), w = Math.max(1, Math.ceil(C.dif(k.hoy, m.f) / 7)); return `<div class="br" style="--c:var(--verde)"><div><button class="lk" data-a="meta" data-v="${esc(m.id)}">${esc(m.d)}</button><span><b>${eu(m.ap || 0)}</b> de ${eu(m.c)}</span></div><u><s style="width:${Math.min(100, (m.ap || 0) / m.c * 100)}%"></s></u><div style="align-items:center"><small>${f ? (m.f <= k.hoy ? `La fecha ya ha pasado y faltan ${eu(f)}` : `Aparta ${eu(Math.ceil(f / w))} por semana hasta el ${C.dma(m.f)}`) : 'Conseguida'}</small><button class="b2" data-a="apartar" data-v="${esc(m.id)}">Apartar</button></div></div>`; }).join('') || '<p class="mut">Lo que apartes seguirá en tu saldo, pero no contará como dinero para gastar.</p>'}</section>
      <section id="deudas"><div class="cab"><h2>Deudas</h2><button class="b2" data-a="nuevo" data-v="prestamo">Añadir</button></div>${abiertas.length ? `<p>Te deben ${eu(md)} · Debes ${eu(yo)}</p>` : '<p class="mut">Nadie te debe nada y no debes nada.</p>'}<ul class="lis">${S.deudas.slice().sort((a, b) => !!a.s - !!b.s || (a.f < b.f ? 1 : -1)).slice(0, 30).map(d => `<li><button class="t" data-a="deuda" data-v="${esc(d.id)}" style="min-height:44px">${esc(d.p || 'Alguien')} ${d.c > 0 ? 'te debe' : 'espera que le pagues'}<small>${esc([d.d, C.dma(d.f), d.s ? 'saldada' : ''].filter(Boolean).join(' · '))}</small></button>${eu(Math.abs(d.c))}${d.s ? '' : `<button class="b2" data-a="saldar" data-v="${esc(d.id)}">Saldar</button>`}</li>`).join('')}</ul></section>
      <section><div class="cab"><h2>Eventos</h2></div>${C.orden(ev).map(([n, c]) => `<button class="br" data-a="ver" data-k="e" data-v="${esc(n)}"><div><b>${esc(n)}</b><b>${eu(c)}</b></div><small>${C.orden(evn[n]).map(x => `${esc(x[0])} ${eu(x[1])}`).join(' · ')}</small></button>`).join('') || '<p class="mut">Agrupa los gastos de un viaje: en Movimientos, filtra los que quieras y pulsa «Cambiar todos» para ponerles un evento.</p>'}</section>`;
  },
  ajustes() {
    const u = usos('k', 'gasto'), ul = usos('l'), q = S.cfg.cuadre;
    return `<section><div class="cab"><h2>Cuadrar saldo</h2><button class="b" data-a="cuadrar">Cuadrar</button></div><p class="mut">Escribes lo que tienes de verdad y se corrige la diferencia. ${q ? `Última vez: ${C.dma(q.f)}.` : 'Aún no lo has hecho.'}</p></section>
      <section><h2>Tus datos</h2><div class="fila" style="margin-top:12px"><button class="b" data-a="copia">Guardar copia</button>${puedeEnviar ? '<button class="b2" data-a="envia">Enviar copia</button>' : ''}<button class="b2" data-a="csv">Abrir copia o CSV</button><button class="b2" data-a="excel">Descargar Excel</button><button class="b2" data-a="expcsv">Descargar CSV</button></div><p class="mut" style="margin-top:10px">${S.movs.length} movimientos, guardados solo en este dispositivo. ${lee('copia') ? `Última copia: ${C.dma(lee('copia'))}.` : 'Aún no has guardado ninguna copia.'} Si borras los datos del navegador o pierdes el móvil, solo podrás recuperarlos con una copia.</p></section>${instalar()}
      <section class="cols"><div><div class="cab"><h2>Categorías</h2><button class="b2" data-a="cat">Añadir</button></div><ul class="lis">${cats().map(x => `<li><button class="t fila" data-a="cat" data-v="${esc(x.n)}" style="min-height:44px"><span class="pt" style="--c:${esc(x.c)}"></span>${esc(x.n)}${x.a ? ' <small>archivada</small>' : ''}</button><small>${u[x.n] || 0}</small></li>`).join('')}</ul></div>
      <div><div class="cab"><h2>Lugares</h2><button class="b2" data-a="lug">Añadir</button></div><ul class="lis">${lugs().map(x => `<li><button class="t" data-a="lug" data-v="${esc(x.n)}" style="min-height:44px">${esc(x.n)}${x.a ? ' <small>archivado</small>' : ''}</button><small>${ul[x.n] || 0}</small></li>`).join('')}</ul></div></section>
      ${S.cfg.plant.length ? `<section><h2>Botones de un toque</h2><ul class="lis">${S.cfg.plant.map((p, i) => `<li><span class="t">${esc(p.d)} ${eu(p.c)}</span><button class="lk" data-a="noplant" data-v="${i}">Quitar</button></li>`).join('')}</ul></section>` : ''}
      <section><h2>Recordatorio</h2><label class="ck"><input type="checkbox" id="rec" ${S.cfg.rec ? 'checked' : ''}>Avisarme al abrir si hoy no he apuntado nada</label><label style="max-width:240px">A partir de las<select id="recH">${[...Array(24)].map((_, h) => `<option value="${h}" ${h === S.cfg.recH ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label><p class="mut" style="margin-top:8px">No puede enviarte avisos cuando está cerrada.</p></section>`;
  }
};
const filaFijo = (p, hoy) => `<li><span class="t">${esc(p.x.d)}<small>${p.f < hoy ? 'Tocaba el ' + C.dma(p.f) : p.f === hoy ? 'Toca hoy' : 'El ' + C.dma(p.f)}</small></span>${eu(p.x.c)}<span class="fila"><button class="b2" data-a="pagado" data-v="${esc(p.x.id)}" data-k="${p.f}">Pagado</button><button class="lk" data-a="omitir" data-v="${esc(p.x.id)}" data-k="${p.f}">Omitir</button></span></li>`;
const barraLim = (n, l, g) => `<button class="br" data-a="limite" data-v="${esc(n)}" style="--c:${g > l ? 'var(--rojo)' : g >= l * .8 ? 'var(--ambar)' : color(n)}"><div><span>${esc(n)}</span><span><b>${eu(g)}</b> de ${eu(l)}</span></div><u><s style="width:${Math.min(100, g / l * 100)}%"></s></u><small>${g > l ? `Te has pasado ${eu(g - l)}` : `Te quedan ${eu(l - g)}`}</small></button>`;
const nivel = (c, v) => { const i = v.findIndex(x => c <= x); return i < 0 ? 4 : i + 1; };
const cortes = d => { const v = Object.values(d).filter(x => x > 0).sort((a, b) => a - b), q = p => v[Math.floor(v.length * p)] || 0; return [q(.25), q(.5), q(.8)]; };
function calor(d, a, b) {
  const v = cortes(d), T = [0, 20, 42, 68, 100]; let f = C.mas(a, -C.dow(a)), h = `<span></span>${'LMXJVSD'.split('').map(x => `<span>${x}</span>`).join('')}`, mes = '';
  while (f <= b) { const m = f.slice(0, 7) < a.slice(0, 7) ? a.slice(0, 7) : f.slice(0, 7); h += `<span style="overflow:visible;width:0;white-space:nowrap">${m !== mes ? C.MES[+m.slice(5) - 1].slice(0, 3) : ''}</span>`; mes = m; for (let i = 0; i < 7; i++, f = C.mas(f, 1)) h += f < a || f > b ? '<span></span>' : `<i title="${C.dma(f)}: ${C.eur(d[f] || 0)}" ${d[f] > 0 ? `style="background:color-mix(in srgb,var(--rojo) ${T[nivel(d[f], v)]}%,var(--sur))"` : ''}></i>`; }
  return `<div class="calor">${h}</div>`;
}
function calendario(hoy) {
  const a = C.iniMes(S.cal), b = C.finMes(a), r = C.resumen(L, a, b), v = cortes(r.dia), P = {}; for (const p of C.pendientes(S.fijos, S.movs, b)) if (p.f >= a) (P[p.f] = P[p.f] || []).push(p.x);
  let h = 'LMXJVSD'.split('').map(x => `<small>${x}</small>`).join('') + '<span></span>'.repeat(C.dow(a));
  for (let f = a; f <= b; f = C.mas(f, 1)) { const g = r.dia[f] || 0; h += `<button data-a="dia" data-v="${f}" class="${f === hoy ? 'hoy ' : ''}${P[f] ? 'fj ' : ''}${g > 0 ? ['', 'g1', 'g1', 'g2x', 'g3'][nivel(g, v)] : ''}" aria-pressed="${S.dia === f}">${+f.slice(8)}${g ? `<small class="eu">${g >= 1000 ? Math.round(g / 100) : C.num(g)}</small>` : ''}</button>`; }
  const d = S.dia && S.dia >= a && S.dia <= b ? S.dia : null;
  return `<div class="cal">${h}</div><p class="mut" style="margin-top:10px">Euros gastados cada día. El punto amarillo es un pago fijo.</p>${d ? `<div style="margin-top:8px">${porDias(L.filter(m => m.f === d), hoy) || `<p><b>${C.diaTxt(d, hoy)}</b>: sin movimientos.</p>`}${(P[d] || []).map(x => `<p>Pago previsto: ${esc(x.d)}, ${eu(x.c)}</p>`).join('')}</div>` : ''}`;
}

// ---------- gráfico de línea, con tramos a 45 grados ----------
function linea(id, pts, H) {
  const s = $('#' + id); if (!s || !pts.length) return; const W = s.clientWidth, h = s.clientHeight, w = H ? 10 : 6, pl = H ? 0 : 6, pr = 26, pt = 30, pb = 30;
  const vs = pts.map(p => p.v), mn = Math.min(0, ...vs), mx = Math.max(100, ...vs), x = i => pts.length < 2 ? W / 2 : pl + i / (pts.length - 1) * (W - pl - pr), y = v => pt + (mx - v) / (mx - mn) * (h - pt - pb);
  let d = `M${x(0)} ${y(vs[0])}`; const dx = x(1) - x(0); for (let i = 1; i < pts.length; i++) { const t = Math.min(dx, Math.max(3, Math.abs(y(vs[i]) - y(vs[i - 1])))); if (vs[i] !== vs[i - 1]) d += `H${(x(i) - t).toFixed(1)}`; d += `L${x(i).toFixed(1)} ${y(vs[i]).toFixed(1)}`; }
  const iM = vs.indexOf(Math.max(...vs)), n = pts.length - 1, meses = pts.map((p, i) => [p, i]).filter(([p, i]) => p.f.endsWith('-01') && x(i) > 20 && x(i) < W - 46), salto = Math.ceil(meses.length * 44 / Math.max(1, W));
  s.setAttribute('viewBox', `0 0 ${W} ${h}`);
  s.innerHTML = `<path d="M0 ${y(0)}H${W}" stroke="var(--lin)" stroke-width="2"/>${meses.filter((_, i) => i % salto === 0).map(([p, i]) => `<path d="M${x(i)} ${h - pb + 4}v6" stroke="var(--mut)"/><text x="${x(i)}" y="${h - 6}" text-anchor="middle">${C.MES[+p.f.slice(5, 7) - 1].slice(0, 3)}</text>`).join('')}
    <path d="${d}" stroke="var(--azul)" stroke-width="${w}"/>${iM !== n ? `<circle cx="${x(iM)}" cy="${y(vs[iM])}" r="${w * .75}" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><text class="eu" x="${Math.min(W - 74, Math.max(34, x(iM)))}" y="${y(vs[iM]) - 15}" text-anchor="middle">${C.eur(vs[iM])}</text>` : ''}
    <circle cx="${x(n)}" cy="${y(vs[n])}" r="${w}" fill="var(--bg)" stroke="var(--ink)" stroke-width="4"/><circle class="cur" r="6" fill="var(--ink)" stroke="none" visibility="hidden"/>`;
  const cur = s.querySelector('.cur'), cap = $('#' + id + '-c');
  s.onpointermove = s.onpointerdown = e => { const b = s.getBoundingClientRect(), i = Math.max(0, Math.min(n, Math.round((e.clientX - b.left - pl) / (W - pl - pr) * n))); cur.setAttribute('cx', x(i)); cur.setAttribute('cy', y(vs[i])); cur.setAttribute('visibility', 'visible'); cap.innerHTML = `${C.diaTxt(pts[i].f, C.hoy())}: <b>${eu(vs[i])}</b>`; };
}
function graficos() {
  const hoy = C.hoy();
  if (S.view === 'inicio') linea('g-hero', C.serie(L, C.mas(hoy, -59), hoy), 1);
  if (S.view === 'analisis') { const p = C.periodo(S.per.t, S.per.ref, hoy, L, S.per.a, S.per.b); linea('g-saldo', C.serie(L, p.a, p.fin)); const c = $('#calor'); if (c) c.scrollLeft = 1e5; }
}

// ---------- lista con filtros ----------
const CAMPOS = [['t', 'Tipo'], ['k', 'Categoría'], ['l', 'Lugar'], ['m', 'Método'], ['e', 'Evento']];
const filtrados = () => {
  const q = S.q, n = C.norm(q.txt), rev = q.rev ? C.revisar(S.movs) : null;
  return L.filter(m => (!q.t || m.t === q.t) && (!q.k || (q.k === 'Sin categoría' ? m.t === 'gasto' && !m.k : m.k === q.k)) && (!q.l || (q.l === 'Sin lugar' ? m.t === 'gasto' && !m.l : m.l === q.l)) && (!q.m || (q.m === '-' ? !m.m : m.m === q.m)) && (!q.e || m.e === q.e) && (!q.ori || (m.t === 'ingreso' && (m.d || 'Sin origen') === q.ori)) && (!q.a || m.f >= q.a) && (!q.b || m.f <= q.b) && (!q.x || m.x) && (!rev || rev.has(m.id)) && (!n || C.norm([m.d, m.k, m.l, m.e, m.n, m.m].join(' ')).includes(n)));
};
function filtros() {
  const op = { t: Object.entries(C.TIPOS), k: cats().map(x => [x.n, x.n]), l: lugs().map(x => [x.n, x.n]), m: [...MET.map(x => [x, x]), ['-', 'Sin método']], e: eventos().map(x => [x, x]) };
  $('#fil').innerHTML = `<div class="g2">${CAMPOS.map(([c, n]) => `<label>${n}<select id="q-${c}" data-q="${c}"><option value="">Todos</option>${op[c].map(([v, t]) => `<option value="${esc(v)}" ${S.q[c] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}<label>Desde<input type="date" id="q-a" data-q="a" value="${S.q.a || ''}"></label><label>Hasta<input type="date" id="q-b" data-q="b" value="${S.q.b || ''}"></label></div><label class="ck"><input type="checkbox" id="q-rev" data-q="rev" ${S.q.rev ? 'checked' : ''}>Solo por revisar</label><label class="ck"><input type="checkbox" id="q-x" data-q="x" ${S.q.x ? 'checked' : ''}>Solo extraordinarios</label>`;
}
function lista() {
  const v = filtrados(), hoy = C.hoy(), act = Object.values(S.q).some(Boolean), i = v.reduce((s, m) => m.t === 'ingreso' ? s + m.c : s, 0), g = v.reduce((s, m) => m.t === 'gasto' ? s - m.c : s, 0), rev = S.q.rev ? C.revisar(S.movs) : null;
  $('#lista').innerHTML = `${act ? `<div class="cab"><p><b>${v.length}</b> ${v.length === 1 ? 'movimiento' : 'movimientos'}. Entran ${eu(i)}, salen ${eu(g)}.</p><span class="fila">${v.some(m => !m.de) ? '<button class="b2" data-a="bloque">Cambiar todos</button>' : ''}<button class="lk" data-a="limpia">Quitar filtros</button></span></div>` : ''}${S.q.ori ? `<p class="mut">Ingresos de ${esc(S.q.ori)}</p>` : ''}
    ${rev ? v.map(m => `<div class="cab" style="border-bottom:1px solid var(--lin);padding-bottom:8px"><div style="flex:1 1 260px">${filaMov(m)}<small>${C.dma(m.f)}. ${esc(rev.get(m.id))}</small></div><button class="b2" data-a="bien" data-v="${esc(m.id)}">Está bien</button></div>`).join('') : porDias(v.slice(0, S.max), hoy)}
    ${!v.length ? `<p class="mut" style="padding:30px 0">${S.q.rev ? 'No queda nada por revisar.' : 'Ningún movimiento coincide.'}</p>` : ''}${!rev && v.length > S.max ? `<button class="b2" data-a="masmov" style="width:100%;margin-top:18px">Ver más</button>` : ''}`;
}

function pinta(fuerza) {
  L = C.libro(S.movs, S.deudas); if (!S.ok) return;
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (S.view === 'movs') { if (fuerza || !$('#lista')) { main.innerHTML = V.movs(); filtros(); if (CAMPOS.concat([['a'], ['b'], ['rev'], ['x']]).some(c => S.q[c[0]])) abreFil(true); } lista(); return; }
  const a = document.activeElement; if (!fuerza && main.contains(a) && /INPUT|SELECT/.test(a.tagName) && a.type !== 'checkbox') { sucio = true; return; }
  sucio = false; main.innerHTML = V[S.view](); graficos();
}
main.addEventListener('focusout', () => setTimeout(() => sucio && pinta()));
const abreFil = v => { $('#fil').hidden = !v; $('#fil-b').setAttribute('aria-expanded', v); };
const ir = v => { S.view = V[v] ? v : 'inicio'; if (location.hash.slice(1) !== S.view) location.hash = S.view; pinta(true); scrollTo(0, 0); };
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v !== S.view && V[v]) ir(v); });
let tr; addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(graficos, 120); });

// ---------- hojas ----------
const abre = h => { hoja.innerHTML = h; if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0; };
const cierra = () => { F = null; hoja.close(); };
hoja.addEventListener('close', () => { F = null; if (!aviso.hidden) document.body.append(aviso); });
hoja.addEventListener('pointerdown', e => { if (e.target === hoja) { const r = hoja.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) cierra(); } });
const cabeza = t => `<div class="hc"><h2 id="hoja-t">${esc(t)}</h2><button type="button" data-a="cierra" aria-label="Cerrar">${X}</button></div>`;
let preg = null;
// Pregunta sencilla: campos [{id,l,t,v,o,ph}] y una función que recibe los valores. Si devuelve un texto, es un error.
function pide(titulo, campos, ok, o = {}) {
  F = null; preg = { campos, ok, o };
  abre(`<form id="fp" novalidate>${cabeza(titulo)}${o.intro ? `<p class="mut">${o.intro}</p>` : ''}${campos.map(c => c.t === 'check' ? `<label class="ck"><input type="checkbox" id="p-${c.id}" ${c.v ? 'checked' : ''}>${esc(c.l)}</label>` : `<label>${esc(c.l)}${c.t === 'sel' ? `<select id="p-${c.id}">${c.o.map(([v, t]) => `<option value="${esc(v)}" ${v === c.v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : `<input id="p-${c.id}" type="${c.t === 'date' ? 'date' : 'text'}" ${c.t === 'imp' ? 'inputmode="decimal"' : ''} ${c.dl ? `list="dl-${c.id}"` : ''} autocomplete="off" placeholder="${esc(c.ph || '')}" value="${esc(c.t === 'imp' && c.v != null && c.v !== '' ? (c.v < 0 ? '-' : '') + C.num(c.v) : c.v || '')}">${c.dl ? `<datalist id="dl-${c.id}">${c.dl.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`}</label>`).join('')}
    <div id="p-r">${o.vivo ? o.vivo(vals(campos)) : ''}</div><p class="ojo" id="p-e" hidden></p><div class="pie">${o.borra ? '<button type="button" class="b2 neg" data-a="p-borra">Eliminar</button>' : ''}${o.solo ? '<button type="button" class="b" data-a="cierra">Cerrar</button>' : `<button class="b">${esc(o.b || 'Guardar')}</button>`}</div></form>`);
}
function vals(cs) { const r = {}; for (const c of cs) { const e = $('#p-' + c.id); r[c.id] = !e ? (c.v ?? '') : c.t === 'check' ? e.checked : c.t === 'imp' ? (e.value.trim() ? C.calc(e.value) : null) : e.value.trim(); if (c.t === 'imp' && e && e.value.trim() && r[c.id] == null) r.mal = `No entiendo el importe de «${c.l}».`; } return r; }

// ---------- formulario de movimiento ----------
const TEC = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', ',', '0', '⌫', '+'];
function form(m = {}) {
  const ult = S.movs.filter(x => x.t === 'gasto' && x.l).sort((a, b) => (b.ts || 0) - (a.ts || 0) || (a.f < b.f ? 1 : -1))[0], um = S.movs.filter(x => x.m && x.ts && x.t === (m.t || 'gasto')).sort((a, b) => b.ts - a.ts)[0];
  F = { t: 'gasto', txt: '', d: '', k: '', l: m.id ? '' : ult?.l || '', m: m.id ? '' : um?.m || '', m2: '', e: '', n: '', f: C.hoy(), div: '1', quien: 'yo', p: '', dir: 'doy', ...m };
  if (m.id) { const e = m.op && C.calc(m.op); F.txt = m.t === 'traspaso' ? C.num(m.tc) : e != null && e !== '' && e === (C.est(m) ? Math.abs(m.c) : m.c) ? m.op : (C.est(m) ? '' : m.c < 0 ? '-' : '') + C.num(C.est(m) ? Math.abs(m.c) : m.c); F.fset = F.kset = true; }
  else if (m.c) F.txt = F.txt || C.num(Math.abs(m.c));
  pintaForm(); if (!m.id && matchMedia('(pointer:fine)').matches) $('#fi').focus();
}
const fichas = (c, v, act) => v.map(([n, col]) => `<button type="button" class="ficha" data-a="f-${act || c}" data-v="${esc(n)}" aria-pressed="${F[c] === n}">${col ? `<span class="pt" style="--c:${col}"></span>` : ''}${esc(n)}</button>`).join('');
function pintaForm() {
  const raro = !/gasto|ingreso|traspaso|prestamo/.test(F.t) || (F.id && F.t === 'prestamo'), u = usos('k', 'gasto'), ul = usos('l');
  const cs = cats().filter(x => !x.a || x.n === F.k).sort((a, b) => (u[b.n] || 0) - (u[a.n] || 0)).map(x => [x.n, x.c]), ls = lugs().filter(x => !x.a || x.n === F.l).sort((a, b) => (ul[b.n] || 0) - (ul[a.n] || 0)).map(x => [x.n]);
  abre(`<form id="fm" novalidate>${cabeza(F.id ? raro ? C.TIPOS[F.t] : 'Editar movimiento' : F.fj ? 'Pago fijo' : 'Nuevo movimiento')}
    ${raro ? '' : `<div class="seg" role="group" aria-label="Tipo">${['gasto', 'ingreso', 'traspaso', ...(F.id ? [] : ['prestamo'])].filter(t => !F.id || (F.t === 'traspaso') === (t === 'traspaso')).map(t => `<button type="button" data-a="f-t" data-v="${t}" aria-pressed="${F.t === t}">${C.TIPOS[t]}</button>`).join('')}</div>`}
    <div><input id="fi" inputmode="none" autocomplete="off" aria-label="Importe" placeholder="0,00" value="${esc(F.txt)}"><p id="fr" class="mut"></p></div>
    <div class="tec">${TEC.map(t => `<button type="button" data-a="tec" data-v="${t}" class="${/[\d,]/.test(t) ? '' : 'o'}" ${t === '⌫' ? 'aria-label="Borrar"' : ''}>${t}</button>`).join('')}</div>
    ${F.t === 'gasto' ? `<div class="fila" id="f-cats">${fichas('k', cs)}</div>` : ''}
    ${F.t === 'traspaso' ? `<div><h3 style="margin-bottom:8px">Sale de</h3><div class="fila">${['Efectivo', 'Banco'].map(n => `<button type="button" class="ficha" data-a="f-m" data-v="${n}" aria-pressed="${F.m === n}">${n === 'Efectivo' ? 'Efectivo, va al banco' : 'Banco, va a efectivo'}</button>`).join('')}</div></div>` : ''}
    ${F.t === 'prestamo' && !F.id ? `<div class="seg">${[['doy', 'Presto yo'], ['cojo', 'Me prestan']].map(x => `<button type="button" data-a="f-dir" data-v="${x[0]}" aria-pressed="${F.dir === x[0]}">${x[1]}</button>`).join('')}</div><label>Persona<input id="f-p" data-f="p" value="${esc(F.p)}" autocomplete="off"></label>` : ''}
    <div><label>${F.t === 'ingreso' ? '¿De quién o de qué?' : 'Descripción'}<input id="f-d" data-f="d" value="${esc(F.d)}" autocomplete="off" enterkeyhint="done"></label><div class="sug" id="f-sug"></div></div>
    <div><h3 style="margin-bottom:8px">Fecha</h3><div class="fila">${[['Hoy', 0], ['Ayer', -1]].map(([n, d]) => `<button type="button" class="ficha" data-a="f-f" data-v="${d}" aria-pressed="${F.f === C.mas(C.hoy(), d)}">${n}</button>`).join('')}<input type="date" id="f-f" data-f="f" value="${F.f}" aria-label="Otra fecha" style="flex:1 1 150px;width:auto"></div><p class="ojo" id="f-av" hidden style="margin-top:8px"></p></div>
    ${C.est(F) || F.t === 'prestamo' ? `<div><h3 style="margin-bottom:8px">${F.t === 'ingreso' ? 'Lo recibes en' : 'Pagas con'}</h3><div class="fila">${fichas('m', MET.map(x => [x]))}</div></div>` : ''}
    ${F.t === 'gasto' ? `<div><h3 style="margin-bottom:8px">Lugar</h3><div class="fila">${fichas('l', ls)}</div></div>` : ''}
    <details ${F.det || F.e || F.n || F.x || F.r ? 'open' : ''} id="f-det"><summary>Más opciones</summary><div>
      ${F.t === 'gasto' && !F.id ? `<div class="g2"><label>Dividir entre<input id="f-div" data-f="div" inputmode="numeric" value="${esc(F.div)}"></label><label>¿Quién ha pagado?<select id="f-quien" data-f="quien"><option value="cada" ${F.quien === 'cada' ? 'selected' : ''}>Cada uno lo suyo</option><option value="yo" ${F.quien === 'yo' ? 'selected' : ''}>Yo, todo</option><option value="otro" ${F.quien === 'otro' ? 'selected' : ''}>Otra persona</option></select></label></div><div id="f-divr"></div>` : ''}
      ${C.est(F) ? `<label>Evento<input id="f-e" data-f="e" list="dl-ev" value="${esc(F.e)}" placeholder="Un viaje, una fiesta…" autocomplete="off"></label><datalist id="dl-ev">${eventos().map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}
      <label>Nota<input id="f-n" data-f="n" value="${esc(F.n)}" autocomplete="off"></label>
      ${F.t === 'gasto' ? `<label class="ck"><input type="checkbox" id="f-x" data-f="x" ${F.x ? 'checked' : ''}>Gasto extraordinario</label>` : ''}<label class="ck"><input type="checkbox" id="f-r" data-f="r" ${F.r ? 'checked' : ''}>Marcar para revisar</label>
      ${F.id ? `<div class="fila">${C.est(F) ? '<button type="button" class="b2" data-a="f-dup">Duplicar</button>' : ''}${F.t === 'gasto' ? '<button type="button" class="b2" data-a="f-plant">Crear botón de un toque</button>' : ''}</div>` : ''}</div></details>
    <div class="pie">${F.id ? '<button type="button" class="b2 neg" data-a="f-del">Eliminar</button>' : ''}<button class="b" id="f-ok">Guardar</button></div></form>`);
  F.cs = cs; pintaRes(); pintaFecha();
}
function pintaRes() {
  if (!F) return; const c = C.calc(F.txt), n = Math.max(1, parseInt(F.div) || 1); $('#fr').textContent = C.esOp(F.txt) ? c == null ? 'Operación sin terminar' : '= ' + C.eur(c) : '';
  const e = $('#f-divr'); if (e) e.innerHTML = n > 1 && c ? `<p>Tu parte: <b>${eu(Math.round(c / n))}</b>${F.quien === 'yo' ? `. Te deben ${eu(c - Math.round(c / n))}` : F.quien === 'otro' ? '. Quedará como deuda tuya' : ''}</p>${F.quien === 'cada' ? '' : `<label style="margin-top:10px">${F.quien === 'yo' ? '¿Quién te lo debe?' : '¿A quién se lo debes?'}<input id="f-p" data-f="p" value="${esc(F.p)}" autocomplete="off"></label>`}` : '';
}
const pintaFecha = () => { const h = C.hoy(), e = $('#f-av'), d = C.valida(F.f) ? C.dif(F.f, h) : 0, t = F.id && F.f === F.f0 ? '' : d < 0 ? 'Esta fecha aún no ha llegado.' : d > 30 ? `Esta fecha es de hace ${d} días.` : ''; e.hidden = !t; e.textContent = t; document.querySelectorAll('[data-a="f-f"]').forEach(b => b.setAttribute('aria-pressed', F.f === C.mas(h, +b.dataset.v))); };
const marca = c => hoja.querySelectorAll(`[data-a="f-${c}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === F[c]));
function sugiere() {
  const v = F.t === 'gasto' || F.t === 'ingreso' ? C.similar(S.movs, F.d, F.t).filter(x => C.norm(x.d) !== C.norm(F.d)).slice(0, 4) : [];
  $('#f-sug').innerHTML = v.map((x, i) => `<button type="button" data-a="f-sug" data-v="${i}"><span>${esc(x.d)} <small style="display:inline">${esc(x.k)}</small></span>${eu(x.c)}</button>`).join(''); F.sug = v;
  const ex = C.similar(S.movs, F.d, F.t).find(x => C.norm(x.d) === C.norm(F.d)); if (ex && F.t === 'gasto' && !F.kset) { F.k = ex.k; marca('k'); }
}
async function guardaForm() { navigator.storage?.persist?.();
  let c = C.calc(F.txt); if (c == null || c === 0) return dice(c === 0 ? 'Escribe un importe distinto de cero.' : F.txt ? 'La operación no está completa.' : 'Escribe el importe.');
  if (/gasto|ingreso|traspaso/.test(F.t) || (F.t === 'prestamo' && !F.id)) { if (c < 0) return dice('El importe tiene que ser positivo.'); }
  if (!C.valida(F.f)) return dice('Elige una fecha.');
  if (F.t === 'traspaso' && !F.m) return dice('Elige de dónde sale el dinero.');
  if (F.t === 'gasto' && !F.k) { dice('Elige una categoría.'); $('#f-cats').scrollIntoView({ block: 'center' }); return; }
  const G = F, id = G.id || nid(), ts = G.id ? G.ts || 0 : Date.now(), f = G.id || G.fset ? G.f : C.hoy(), b = $('#f-ok'); b.disabled = true;
  const m = { f, t: G.t, c, d: G.d.trim(), m: G.m, e: G.e.trim(), n: G.n.trim(), r: !!G.r, ts, o: G.o || '', fj: G.fj || '', fk: G.fk || '', xn: !!G.xn, nd: !!G.nd, op: C.esOp(G.txt) ? G.txt.replace(/\s/g, '') : '' };
  let deu = null, txt = G.id ? 'Cambios guardados' : 'Apuntado';
  if (G.t === 'gasto') {
    const n = G.id ? 1 : Math.max(1, parseInt(G.div) || 1), mia = Math.round(c / n); Object.assign(m, { c: -mia, k: G.k, l: G.l, x: !!G.x });
    if (n > 1) { m.op = (C.esOp(G.txt) ? `(${G.txt})` : G.txt) + '/' + n; const base = { f, p: G.p.trim(), d: m.d, ts }; if (G.quien === 'yo') deu = { ...base, c: c - mia, m: G.m }; if (G.quien === 'otro') { deu = { ...base, c: -mia, m: '' }; m.m = ''; } }
  } else if (G.t === 'traspaso') Object.assign(m, { c: 0, tc: c, m: G.m, m2: G.m === 'Efectivo' ? 'Banco' : 'Efectivo' });
  const did = nid();
  let ok;
  if (G.t === 'prestamo' && !G.id) { ok = await guarda(() => pone('deudas', did, { f, p: G.p.trim(), d: m.d, m: G.m, ts, c: G.dir === 'doy' ? c : -c })); txt = 'Deuda apuntada'; }
  else { ok = await guarda(() => pone('mov', id, m)); if (ok && deu) ok = await guarda(() => pone('deudas', did, deu)); }
  if (!ok) { if (document.contains(b)) b.disabled = false; if (F) F.id = F.id || (S.movs.some(x => x.id === id) ? id : undefined); return; }
  cierra();
  dice(txt, async () => { if (G.id) await guarda(() => pone('mov', id, G.orig), 'Cambio deshecho'); else { if (G.t === 'prestamo') await guarda(() => quita('deudas', did), 'Eliminado'); else { await guarda(() => quita('mov', id), 'Eliminado'); if (deu) await guarda(() => quita('deudas', did)); } } });
}

// ---------- descargas ----------
const libs = {}; const lib = u => libs[u] = libs[u] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete libs[u]; no({ code: 'lib' }); }; document.head.append(s); });
async function baja(filename, haz) {
  try { const d = await almacen.use('downloads'); if (!d) return dice('Aquí no se pueden descargar archivos. Prueba desde el navegador.'); await d.save({ filename, data: await haz() }); dice('Archivo descargado'); }
  catch (e) { if (e?.code !== 'declined') dice(e?.code === 'host_unavailable' ? 'Desde esta aplicación no se puede. Abre la página en el navegador.' : e?.code === 'lib' ? 'No se ha podido preparar el archivo.' : 'No se ha podido descargar.'); }
}
async function excel() {
  await lib('xlsx.js'); const cr = [...L].reverse(), H = ['Fecha', 'Tipo', 'Importe', 'Descripción', 'Categoría', 'Lugar', 'Método', 'Evento', 'Nota'];
  const wb = XLSX.utils.book_new(), s = XLSX.utils.aoa_to_sheet([H, ...cr.map(m => { const [y, mo, d] = m.f.split('-').map(Number); return [new Date(Date.UTC(y, mo - 1, d)), C.TIPOS[m.t], m.c / 100, m.d || '', m.k || '', m.l || '', m.m || '', m.e || '', m.n || '']; })], { cellDates: false, dateNF: 'dd/mm/yyyy' });
  for (let i = 2; i <= cr.length + 1; i++) { if (s['A' + i]) { const [y, mo, d] = cr[i - 2].f.split('-').map(Number); s['A' + i] = { t: 'n', v: Date.UTC(y, mo - 1, d) / 864e5 + 25569, z: 'dd/mm/yyyy' }; } if (s['C' + i]) s['C' + i].z = '#,##0.00 "€"'; }
  s['!cols'] = [12, 13, 12, 32, 14, 15, 11, 16, 40].map(w => ({ wch: w })); s['!autofilter'] = { ref: `A1:I${cr.length + 1}` };
  const n = cr.length + 1, r = XLSX.utils.aoa_to_sheet([['Concepto', 'Importe'], ['Ingresos', 0], ['Gastos', 0], ['Saldo', 0]]);
  r.B2 = { t: 'n', f: `SUMIFS(Movimientos!C2:C${n},Movimientos!B2:B${n},"Ingreso")`, v: L.reduce((t, m) => m.t === 'ingreso' ? t + m.c : t, 0) / 100, z: '#,##0.00 "€"' }; r.B3 = { t: 'n', f: `-SUMIFS(Movimientos!C2:C${n},Movimientos!B2:B${n},"Gasto")`, v: L.reduce((t, m) => m.t === 'gasto' ? t - m.c : t, 0) / 100, z: '#,##0.00 "€"' }; r.B4 = { t: 'n', f: `SUM(Movimientos!C2:C${n})`, v: C.saldo(L) / 100, z: '#,##0.00 "€"' }; r['!cols'] = [{ wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, r, 'Resumen'); XLSX.utils.book_append_sheet(wb, s, 'Movimientos'); return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}
async function pdf() {
  await lib('jspdf.js'); const P = S.per, hoy = C.hoy(), p = C.periodo(P.t, P.ref, hoy, L, P.a, P.b), r = C.resumen(L, p.a, p.fin, P.sx), D = new jspdf.jsPDF(), W = 180, t = s => String(s).replace(/\u00a0/g, ' ').replace(/−/g, '-').replace(/[^\u0020-\u00ff€]/g, '');
  let y = 24; const tx = (s, x, o = {}) => { D.setFont('helvetica', o.b ? 'bold' : 'normal'); D.setFontSize(o.z || 11); D.setTextColor(...(o.c || [17, 20, 24])); D.text(t(s), x, y, { align: o.a || 'left' }); }, sal = n => { if (y + n > 282) { D.addPage(); y = 22; } };
  tx(p.t.replace(/^./, x => x.toUpperCase()), 15, { b: 1, z: 24 }); y += 8; tx(`Del ${C.dma(p.a)} al ${C.dma(p.fin)}${P.sx ? ', sin gastos extraordinarios' : ''}`, 15, { c: [87, 93, 102] }); y += 14;
  [['Entra', C.eur(r.ing)], ['Sale', C.eur(r.gas)], ['Diferencia', C.eur(r.ing - r.gas, 1)], ['Saldo al final', C.eur(C.saldo(L.filter(m => m.f <= p.fin)))]].forEach(([a, b], i) => { const x = 15 + i * 46; tx(a, x, { z: 10, c: [87, 93, 102] }); y += 7; tx(b, x, { b: 1, z: 15 }); y -= 7; }); y += 22;
  const bl = (n, o, tot) => { const v = C.orden(o); if (!v.length) return; sal(26); tx(n, 15, { b: 1, z: 14 }); y += 8; for (const [k, c] of v) { sal(10); tx(D.splitTextToSize(t(k), 90)[0], 15); tx(`${C.eur(c)}   ${C.pct(c / tot * 100)}`, 195, { a: 'right' }); D.setFillColor(10, 92, 255); D.rect(15, y + 1.8, Math.max(.6, c / v[0][1] * W), 1.4, 'F'); y += 9; } y += 6; };
  bl('En qué se va', r.cat, r.gas); bl('Dónde gastas', r.lug, r.gas); bl('De dónde viene', r.ori, r.ing);
  sal(26); tx('Gastos más grandes', 15, { b: 1, z: 14 }); y += 8; for (const m of r.gastos.slice().sort((a, b) => a.c - b.c).slice(0, 10)) { sal(8); tx(C.dma(m.f), 15); tx(D.splitTextToSize(t(m.d || m.k || ''), 105)[0], 42); tx(C.eur(-m.c), 195, { a: 'right' }); y += 7; }
  return D.output('arraybuffer');
}

// ---------- acciones ----------
const mov = id => S.movs.find(m => m.id === id), selC = v => [['', 'Elige'], ...cats().filter(x => !x.a || x.n === v).map(x => [x.n, x.n])];
const cambia = (m, p) => pone('mov', m.id, { ...m, ...p });
const A = {
  ir: v => { if (v === 'movs') S.q = {}; ir(v); }, priv: () => { const p = document.body.classList.toggle('priv'); pon('priv', p); $('#ojo').setAttribute('aria-label', p ? 'Mostrar importes' : 'Ocultar importes'); },
  nuevo: v => form({ t: v || 'gasto' }), mov: v => { const m = mov(v); if (m) form({ ...m, orig: { ...m }, f0: m.f }); }, cierra, nada: () => { pon('nada', C.hoy()); pinta(true); },
  tec: v => { const i = $('#fi'); let t = i.value; if (v === '⌫') t = t.slice(0, -1); else if (/[+×÷−]/.test(v)) t = t.replace(/[+×÷−]$/, '') + (t || v === '−' ? v : ''); else t += v; i.value = F.txt = t; pintaRes(); },
  'f-t': v => { F.t = v; F.det = $('#f-det').open; if (v === 'traspaso' && !/Efectivo|Banco/.test(F.m)) F.m = ''; if (v !== 'traspaso' && F.m === 'Banco') F.m = ''; pintaForm(); }, 'f-k': v => { F.k = v; F.kset = true; marca('k'); }, 'f-l': v => { F.l = F.l === v ? '' : v; marca('l'); }, 'f-m': v => { F.m = F.m === v && F.t !== 'traspaso' ? '' : v; marca('m'); }, 'f-dir': v => { F.dir = v; marca('dir'); },
  'f-f': v => { F.f = C.mas(C.hoy(), +v); F.fset = +v !== 0; $('#f-f').value = F.f; pintaFecha(); },
  'f-sug': v => { const x = F.sug[v]; F.d = x.d; $('#f-d').value = x.d; if (F.t === 'gasto') { F.k = x.k; F.kset = true; marca('k'); if (x.l && !F.id) { F.l = x.l; marca('l'); } } if (!F.txt) { F.txt = $('#fi').value = C.num(x.c); pintaRes(); } $('#f-sug').innerHTML = ''; },
  'f-dup': () => { const { id, o, ts, fj, fk, r, n, orig, f0, ...m } = F; form({ ...m, txt: F.txt, f: C.hoy(), fset: false }); dice('Copia lista. Revísala y guarda.'); },
  'f-plant': async () => { const m = F; if (await cfg({ plant: [...S.cfg.plant, limpio({ d: m.d || m.k, c: Math.abs(m.c), k: m.k, l: m.l, m: m.m })] })) { cierra(); dice('Botón creado en Inicio'); } },
  'f-del': async () => { const id = F.id, m = { ...F.orig }; cierra(); await guarda(() => quita('mov', id), 'Movimiento eliminado', () => guarda(() => pone('mov', id, m), 'Recuperado')); },
  plant: async v => { const p = S.cfg.plant[v], id = nid(); await guarda(() => pone('mov', id, { ...p, c: -p.c, t: 'gasto', f: C.hoy(), ts: Date.now() }), `${p.d} apuntado`, () => guarda(() => quita('mov', id), 'Eliminado')); },
  noplant: v => cfg({ plant: S.cfg.plant.filter((_, i) => i !== +v) }),
  filtros: () => abreFil($('#fil').hidden), limpia: () => { S.q = {}; S.max = 80; pinta(true); }, masmov: () => { S.max += 120; lista(); },
  ver: (v, k) => { const p = S.view === 'analisis' ? C.periodo(S.per.t, S.per.ref, C.hoy(), L, S.per.a, S.per.b) : null; S.q = { [k]: v === '1' ? true : v }; if (k === 'k' || k === 'l') S.q.t = 'gasto'; if (p) { S.q.a = p.a; S.q.b = p.fin; } S.max = 80; ir('movs'); },
  bien: async v => { const m = mov(v), a = { ...m }; if (m.t === 'gasto' && !m.k && !m.r) return A.mov(v); await guarda(() => cambia(m, m.r ? { r: false } : { nd: true }), 'Revisado', () => guarda(() => pone('mov', v, a))); },
  bloque: () => { const v = filtrados().filter(m => !m.de); pide(`Cambiar ${v.length} ${v.length === 1 ? 'movimiento' : 'movimientos'}`, [{ id: 'e', l: 'Evento', dl: eventos(), ph: 'Dejar como está' }, { id: 'k', l: 'Categoría de los gastos', t: 'sel', o: [['', 'Dejar como está'], ...selC().slice(1)] }, { id: 'l', l: 'Lugar de los gastos', t: 'sel', o: [['', 'Dejar como está'], ...lugs().map(x => [x.n, x.n])] }, { id: 'm', l: 'Método', t: 'sel', o: [['', 'Dejar como está'], ...MET.map(x => [x, x])] }, { id: 'x', l: 'Marcar los gastos como extraordinarios', t: 'check' }], async r => {
      const an = v.map(m => ({ ...m })); if (!r.e && !r.k && !r.l && !r.m && !r.x) return 'No has elegido ningún cambio.'; cierra(); dice('Guardando…');
      const mal = await varios(v.filter(m => C.est(m)), m => { const p = {}; if (r.e) p.e = r.e; if (r.m) p.m = r.m; if (m.t === 'gasto') { if (r.k) p.k = r.k; if (r.l) p.l = r.l; if (r.x) p.x = true; } return cambia(m, p); });
      dice(mal ? `${mal} no se han podido cambiar.` : 'Cambios guardados', () => varios(an, m => pone('mov', m.id, m)).then(() => dice('Deshecho')));
    }, { intro: 'Solo cambia ingresos y gastos.' }); },
  per: v => { S.per.t = v; S.per.ref = C.hoy(); if (v === 'rango' && !S.per.a) { S.per.a = C.iniMes(C.hoy()); S.per.b = C.hoy(); } pinta(true); }, mueve: v => { const n = { mes: 1, tri: 3, curso: 12 }[S.per.t]; S.per.ref = C.masMes(S.per.ref, n * v, 1); pinta(true); },
  extras: () => { const v = C.extra(S.movs); pide('Gastos fuera de lo normal', v.map((m, i) => ({ id: 'x' + i, l: `${m.d}, ${C.eur(-m.c)} (${C.dma(m.f)})`, t: 'check', v: true })), async r => { cierra(); const mal = await varios(v.map((m, i) => [m, r['x' + i]]), ([m, s]) => cambia(m, s ? { x: true } : { xn: true })); if (!mal) dice('Guardado'); }, { intro: 'Deja marcados los que fueron algo puntual. Seguirán contando en el saldo.' }); },
  cal: v => { S.cal = C.masMes(S.cal, +v, 1); S.dia = null; pinta(true); }, dia: v => { S.dia = S.dia === v ? null : v; pinta(true); },
  permitir: () => { const k = calc(); pide('¿Me lo puedo permitir?', [{ id: 'c', l: '¿Cuánto cuesta?', t: 'imp', ph: '25' }], () => { cierra(); }, { solo: true, vivo: r => { if (r.c == null || r.c <= 0) return '<p class="mut">Escribe un precio y te digo cómo te quedarías. No se guarda nada.</p>'; const q = k.libre - r.c, l = q - k.pc, d = Math.floor(l / k.quedan), dr = C.dura(q, k.r.dia, C.pendientes(S.fijos, S.movs, C.mas(k.hoy, 730)), k.hoy); return `<p class="clave ${l < 0 ? 'neg' : ''}">${q < 0 ? 'No te llega' : l < 0 ? 'No cubrirías los pagos fijos' : d < k.r.dia ? 'Sí, pero muy justo' : 'Sí, puedes'}</p><ul class="lis" style="margin-top:8px"><li><span>Te quedarían</span>${eu(q, 1)}</li>${k.pc ? `<li><span>Pagos fijos pendientes este mes</span>${eu(k.pc)}</li>` : ''}<li><span>Para gastar al día hasta el ${C.dma(k.fin)}</span>${eu(Math.max(0, d))}</li><li><span>Sueles gastar al día</span>${eu(k.r.dia)}</li>${q >= 0 && dr && !dr.ya ? `<li><span>Te duraría hasta</span><b>${dr.f === k.hoy ? 'hoy' : C.dma(dr.f)}</b></li>` : ''}</ul>`; } }); },
  cuadrar: () => { const s = C.saldo(L), q = C.cuentas(L, S.cfg.cuadre); pide('Cuadrar saldo', [{ id: 'ef', l: 'Tengo en efectivo', t: 'imp', v: q?.ef, ph: '0,00' }, { id: 'ba', l: 'Tengo en el banco', t: 'imp', v: q?.ba, ph: '0,00' }], async r => {
      if (r.ef == null && r.ba == null) return 'Escribe al menos una cantidad.'; const ef = r.ef || 0, ba = r.ba || 0, dif = ef + ba - C.saldo(L), ts = Date.now(), id = nid(), an = S.cfg.cuadre;
      if (dif && !await guarda(() => pone('mov', id, { f: C.hoy(), t: 'ajuste', c: dif, d: 'Ajuste de saldo', ts }))) return 'No se ha podido guardar.';
      if (await cfg({ cuadre: { f: C.hoy(), ts, ef, ba } })) { cierra(); dice(dif ? `Ajuste de ${C.eur(dif, 1)} guardado` : 'Reparto guardado', async () => { if (dif) await guarda(() => quita('mov', id)); await cfg({ cuadre: an }); }); }
    }, { b: 'Aceptar', intro: `Según tus movimientos tienes ${eu(s)}.`, vivo: r => { if (r.ef == null && r.ba == null) return ''; const d = (r.ef || 0) + (r.ba || 0) - s; return d ? `<p>En total ${eu((r.ef || 0) + (r.ba || 0))}. Se añadirá un ajuste de <b>${eu(d, 1)}</b>.</p>` : '<p><b>Cuadra.</b> Solo se guardará el reparto.</p>'; } }); },
  fijo: (v, _, base) => { const x = S.fijos.find(f => f.id === v) || base || {}, id = x.id || nid(); pide(x.id ? 'Editar pago fijo' : 'Nuevo pago fijo', [{ id: 'd', l: 'Nombre', v: x.d }, { id: 'c', l: 'Importe', t: 'imp', v: x.c }, { id: 'k', l: 'Categoría', t: 'sel', v: x.k, o: selC(x.k) }, { id: 'cada', l: 'Se repite', t: 'sel', v: x.cada || 'mes', o: Object.entries(C.PASO) }, { id: 'ini', l: x.id ? 'Primer pago' : 'Próximo pago', t: 'date', v: x.ini || C.hoy() }, { id: 'l', l: 'Lugar', t: 'sel', v: x.l || '', o: [['', 'Ninguno'], ...lugs().map(z => [z.n, z.n])] }, { id: 'm', l: 'Método', t: 'sel', v: x.m || '', o: [['', 'Sin indicar'], ...MET.map(z => [z, z])] }, ...(x.id ? [{ id: 'baja', l: 'En pausa', t: 'check', v: x.baja }] : [])], async r => { if (!r.d) return 'Ponle un nombre.'; if (!r.c || r.c < 0) return 'Escribe el importe.'; if (!r.k) return 'Elige una categoría.'; if (!C.valida(r.ini)) return 'Elige una fecha.'; if (await guarda(() => pone('fijos', id, { ...x, ...r }), 'Pago fijo guardado')) cierra(); }, { borra: x.id && (async () => { const a = { ...x }; cierra(); await guarda(() => quita('fijos', id), 'Pago fijo eliminado', () => guarda(() => pone('fijos', id, a))); }) }); },
  rep: v => { const m = mov(v), hoy = C.hoy(); let f = m.f; while (f < hoy) f = C.masMes(f, 1, +m.f.slice(8)); A.fijo(null, null, { d: m.d, c: -m.c, k: m.k, l: m.l, m: m.m, ini: f }); }, norep: v => cfg({ noRep: [...S.cfg.noRep, v] }),
  pagado: async (v, f) => { const x = S.fijos.find(z => z.id === v), id = nid(), hoy = C.hoy(); await guarda(() => pone('mov', id, { f: hoy, t: 'gasto', c: -x.c, d: x.d, k: x.k, l: x.l, m: x.m, ts: Date.now(), fj: x.id, fk: f }), `${x.d} apuntado con fecha de hoy`, () => guarda(() => quita('mov', id), 'Eliminado')); },
  omitir: async (v, f) => { const x = S.fijos.find(z => z.id === v), a = { ...x }; await guarda(() => pone('fijos', v, { ...x, om: { ...(x.om || {}), [f]: true } }), 'Omitido esta vez', () => guarda(() => pone('fijos', v, a))); },
  limite: v => { const b = C.resumen(L, C.masMes(C.iniMes(C.hoy()), -3), C.mas(C.iniMes(C.hoy()), -1), true), nm = Math.max(1, Object.keys(b.mes).length); pide(v ? `Límite de ${v}` : 'Poner límite', [...(v ? [] : [{ id: 'k', l: 'Categoría', t: 'sel', v: '', o: selC() }]), { id: 'c', l: 'Máximo al mes', t: 'imp', v: v ? S.cfg.presup[v] : null }], async r => { const k = v || r.k; if (!k) return 'Elige una categoría.'; if (!r.c || r.c < 0) return 'Escribe el importe.'; if (await cfg({ presup: { ...S.cfg.presup, [k]: r.c } })) { cierra(); dice('Límite guardado'); } }, { vivo: r => { const k = v || r.k; return k ? `<p class="mut">Tu media de los últimos ${nm} meses en ${esc(k)}, sin extraordinarios, es de ${eu(Math.round((b.cat[k] || 0) / nm))}.</p>` : ''; }, borra: v && (async () => { const p = { ...S.cfg.presup }; delete p[v]; if (await cfg({ presup: p })) { cierra(); dice('Límite quitado'); } }) }); },
  meta: v => { const x = S.metas.find(m => m.id === v) || {}, id = x.id || nid(); pide(x.id ? 'Editar meta' : 'Nueva meta', [{ id: 'd', l: '¿Para qué?', v: x.d }, { id: 'c', l: 'Objetivo', t: 'imp', v: x.c }, { id: 'f', l: 'Fecha', t: 'date', v: x.f || C.masMes(C.hoy(), 3) }, { id: 'ap', l: 'Ya apartado', t: 'imp', v: x.ap || 0 }], async r => { if (!r.d) return 'Ponle un nombre.'; if (!r.c || r.c < 0) return 'Escribe el objetivo.'; if (!C.valida(r.f)) return 'Elige una fecha.'; if (await guarda(() => pone('metas', id, { ...x, ...r, ap: Math.max(0, r.ap || 0) }), 'Meta guardada')) cierra(); }, { borra: x.id && (async () => { const a = { ...x }; cierra(); await guarda(() => quita('metas', id), 'Meta eliminada', () => guarda(() => pone('metas', id, a))); }) }); },
  apartar: v => { const x = S.metas.find(m => m.id === v), k = calc(); pide(`Apartar para ${x.d}`, [{ id: 'c', l: 'Cantidad', t: 'imp' }], async r => { if (!r.c) return 'Escribe la cantidad.'; if (r.c > k.libre) return `Solo tienes ${C.eur(Math.max(0, k.libre))} sin apartar.`; const a = { ...x }; if (await guarda(() => pone('metas', v, { ...x, ap: Math.max(0, (x.ap || 0) + r.c) }))) { cierra(); dice('Apartado', () => guarda(() => pone('metas', v, a))); } }, { b: 'Apartar', intro: `Tienes ${eu(k.libre)} sin apartar. Para sacar dinero de la meta, escribe la cantidad con un menos delante.` }); },
  deuda: v => { const x = S.deudas.find(d => d.id === v); if (!x) return; pide('Editar deuda', [{ id: 'dir', l: 'Tipo', t: 'sel', v: x.c > 0 ? 'a' : 'b', o: [['a', 'Me lo deben'], ['b', 'Lo debo yo']] }, { id: 'c', l: 'Importe', t: 'imp', v: Math.abs(x.c) }, { id: 'p', l: 'Persona', v: x.p }, { id: 'd', l: 'Concepto', v: x.d }, { id: 'f', l: 'Fecha', t: 'date', v: x.f }, ...(x.s ? [{ id: 's', l: `Saldada el ${C.dma(x.s.f)}`, t: 'check', v: true }] : [])], async r => { if (!r.c || r.c < 0) return 'Escribe el importe.'; if (!C.valida(r.f)) return 'Elige una fecha.'; const { s, dir, ...o } = r; if (await guarda(() => pone('deudas', v, { ...x, ...o, c: dir === 'a' ? r.c : -r.c, s: x.s && s ? x.s : null }), 'Deuda guardada')) cierra(); }, { borra: async () => { const a = { ...x }; cierra(); await guarda(() => quita('deudas', v), 'Deuda eliminada', () => guarda(() => pone('deudas', v, a))); } }); },
  saldar: v => { const x = S.deudas.find(d => d.id === v); pide(x.c > 0 ? `${x.p || 'Alguien'} te devuelve ${C.eur(x.c)}` : `Pagas ${C.eur(-x.c)} a ${x.p || 'alguien'}`, [{ id: 'm', l: 'Método', t: 'sel', v: x.m || 'Bizum', o: MET.map(z => [z, z]) }], async r => { const a = { ...x }; if (await guarda(() => pone('deudas', v, { ...x, s: { f: C.hoy(), m: r.m, ts: Date.now() } }))) { cierra(); dice('Deuda saldada', () => guarda(() => pone('deudas', v, a))); } }, { b: 'Saldar' }); },
  cat: v => gestiona('cats', 'k', v), lug: v => gestiona('lug', 'l', v),
  csv: () => { $('#fcsv').value = ''; $('#fcsv').click(); }, excel: () => baja(`Mi Balance ${C.hoy()}.xlsx`, excel), expcsv: () => baja(`Mi Balance ${C.hoy()}.csv`, async () => C.aCsv([...L].reverse())), pdf: () => baja('Resumen Mi Balance.pdf', pdf),
  copia: async () => { const d = await almacen.use('downloads'); await d.save({ filename: `Copia Mi Balance ${C.hoy()}.json`, data: textoCopia() }); hecha(); dice('Copia guardada en Descargas'); },
  envia: async () => { try { await navigator.share({ files: [new File([textoCopia()], `Copia Mi Balance ${C.hoy()}.txt`, { type: 'text/plain' })] }); hecha(); dice('Copia enviada'); } catch (e) { if (e?.name !== 'AbortError') A.copia(); } },
  instala: async () => { const i = inst; inst = null; await i.prompt(); pinta(true); },
  'p-borra': () => preg.o.borra()
};
function gestiona(lis, campo, v) {
  const todos = lis === 'cats' ? cats() : lugs(), x = todos.find(z => z.n === v), que = lis === 'cats' ? 'categoría' : 'lugar', n = S.movs.filter(m => m[campo] === v).length, otros = todos.filter(z => z.n !== v);
  pide(v ? v : lis === 'cats' ? 'Nueva categoría' : 'Nuevo lugar', [{ id: 'n', l: 'Nombre', v }, ...(lis === 'cats' ? [{ id: 'c', l: 'Color', t: 'sel', v: x?.c || PAL[todos.length % PAL.length], o: PAL.map((c, i) => [c, ['Verde', 'Azul', 'Rojo', 'Rosa', 'Amarillo', 'Marrón', 'Turquesa', 'Naranja', 'Lima', 'Gris', 'Violeta', 'Granate'][i]]) }] : []), ...(v ? [{ id: 'fus', l: 'Juntar con', t: 'sel', v: '', o: [['', 'No juntar'], ...otros.map(z => [z.n, z.n])] }, { id: 'a', l: 'Archivar (no aparece al apuntar)', t: 'check', v: x?.a }] : [])], async r => {
    if (!r.n) return 'Escribe un nombre.'; const des = r.fus || r.n; if (!r.fus && otros.some(z => C.norm(z.n) === C.norm(r.n))) return 'Ya existe. Usa «Juntar con».';
    let L2 = r.fus ? otros : v ? todos.map(z => z.n === v ? limpio({ n: r.n, c: r.c, a: r.a }) : z) : [...todos, limpio({ n: r.n, c: r.c })]; const p = { [lis]: L2 }, tocan = S.movs.filter(m => m[campo] === v);
    if (v && des !== v) { cierra(); dice('Guardando…'); const mal = await varios(tocan, m => cambia(m, { [campo]: des })) + await varios(S.fijos.filter(f => f[campo] === v), f => pone('fijos', f.id, { ...f, [campo]: des })); if (mal) return dice('No se han podido cambiar todos. Inténtalo otra vez.'); p.plant = S.cfg.plant.map(z => z[campo] === v ? { ...z, [campo]: des } : z); if (lis === 'cats' && S.cfg.presup[v]) { const q = { ...S.cfg.presup }; q[des] = q[des] || q[v]; delete q[v]; p.presup = q; } }
    if (await cfg(p)) { if (hoja.open) cierra(); dice('Guardado'); }
  }, { intro: v ? `${n} ${n === 1 ? 'movimiento' : 'movimientos'}.` : '', b: 'Guardar', borra: v && !n ? async () => { if (await cfg({ [lis]: otros })) { cierra(); dice(`${que.replace(/^./, c => c.toUpperCase())} eliminad${lis === 'cats' ? 'a' : 'o'}`); } } : null });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { if (b.dataset.a === 'omitir' || b.dataset.a === 'pagado') { b.disabled = true; setTimeout(() => b.disabled = false, 1500); f(b.dataset.v, b.dataset.k); } else f(b.dataset.v, b.dataset.k); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fi') { F.txt = t.value; pintaRes(); } else if (t.dataset.f && F) { const k = t.dataset.f; F[k] = t.type === 'checkbox' ? t.checked : t.value; if (k === 'd') sugiere(); if (k === 'div' || k === 'quien') pintaRes(); if (k === 'f') { F.fset = true; pintaFecha(); } }
  else if (t.id === 'q-txt') { S.q.txt = t.value; S.max = 80; lista(); } else if (t.closest?.('#fp')) { $('#p-e').hidden = true; if (preg.o.vivo) $('#p-r').innerHTML = preg.o.vivo(vals(preg.campos)); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.q) { S.q[t.dataset.q] = t.type === 'checkbox' ? t.checked : t.value; S.max = 80; lista(); }
  else if (t.id === 'sx') { S.per.sx = t.checked; pinta(true); } else if (t.id === 'r-a' || t.id === 'r-b') { if (C.valida(t.value)) { S.per[t.id.slice(2)] = t.value; pinta(true); } }
  else if (t.id === 'rec') cfg({ rec: t.checked }); else if (t.id === 'recH') cfg({ recH: +t.value });
  else if (t.id === 'fcsv' && t.files[0]) {
    const tx = await t.files[0].text(); if (/^\ufeff?\s*\{/.test(tx)) { const c = leeCopia(tx.replace(/^\ufeff/, '')); return c ? restaura(c) : dice('Este archivo no es una copia válida de Mi Balance.'); }
    const r = C.importa(tx, S.movs), s = x => r.ok.reduce((a, z) => !x || z.m.t === x ? a + z.m.c : a, 0);
    pide('Importar CSV', [], async () => { if (!r.ok.length) return 'No hay nada nuevo que importar.'; cierra(); navigator.storage?.persist?.(); dice(`Guardando ${r.ok.length} movimientos…`); const mal = await varios(r.ok, x => pone('mov', x.id, x.m)); dice(mal ? `${mal} no se han guardado. Vuelve a importar el archivo: no se duplicará nada.` : `${r.ok.length} movimientos importados`); }, { b: r.ok.length ? `Importar ${r.ok.length}` : 'Nada que importar', intro: '', vivo: () => `<ul class="lis"><li><span>Filas del archivo</span><b>${r.n}</b></li><li><span>Nuevas</span><b>${r.ok.length}</b></li><li><span>Ya estaban</span><b>${r.dup}</b></li><li><span>Ingresos</span>${eu(s('ingreso'))}</li><li><span>Gastos</span>${eu(-s('gasto'))}</li><li><span>Cambio en el saldo</span>${eu(s(), 1)}</li></ul>${r.err.length ? `<p class="ojo">${r.err.length} con errores, no se importan:<br>${r.err.slice(0, 6).map(esc).join('<br>')}</p>` : ''}` });
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'fm') guardaForm();
  else if (f.id === 'rap') { const t = $('#rap-i').value; if (!t.trim()) return $('#rap-i').focus(); const r = C.rapida(t, C.hoy(), S.movs); $('#rap-i').value = ''; $('#rap-i').blur(); const o = { t: r.t, d: r.d, f: r.f, fset: r.f !== C.hoy(), c: r.c, txt: r.op && C.esOp(r.op) ? r.op : '' }; if (r.k) { o.k = r.k; o.kset = true; } if (r.l) o.l = r.l; if (r.m) o.m = r.m; form(o); }
  else if (f.id === 'fp' && !preg.o.solo) { const v = vals(preg.campos), b = f.querySelector('.pie .b'); let m = v.mal; if (!m) { b.disabled = true; m = await preg.ok(v); b.disabled = false; } const er = $('#p-e'); if (typeof m === 'string' && er) { er.textContent = m; er.hidden = false; } }
});

// ---------- arranque ----------
async function arranca(h) {
  if (h) { if (h.per) S.per = h.per; if (h.q) S.q = h.q; if (h.view) S.view = h.view; }
  const v = location.hash.slice(1); if (V[v]) S.view = v;
  if (lee('priv')) document.body.classList.add('priv');
  const lento = setTimeout(() => { if (!S.ok) $('#carga').textContent = 'Está tardando más de lo normal. Cierra otras pestañas de Mi Balance.'; }, 10000);
  const u = window.almacen; db = u ? await almacen.use('db') : null;
  if (!db) { clearTimeout(lento); $('#carga').textContent = 'Este navegador no deja guardar datos. Ábrela en Chrome, fuera del modo incógnito.'; return; }
  const mal = e => { clearTimeout(lento); if (!S.ok) $('#carga').textContent = 'No se han podido cargar tus datos. Vuelve a abrir la página.'; else dice('Se ha perdido la conexión con tus datos. Vuelve a abrir la página.'); };
  const oye = (col, k) => db.collection(col).onSnapshot(s => { S[k] = s.docs.map(d => ({ id: d.id, ...d.data() })); if (k === 'movs' && (S[k].length || !s.metadata.fromCache)) { clearTimeout(lento); if (!S.ok) { S.ok = true; pinta(true); if (h?.F) { F = h.F; pintaForm(); } return; } } pinta(); }, mal);
  db.doc('cfg/main').onSnapshot(s => { if (!s.metadata.fromCache) S.cfgOk = true; if (s.exists) S.cfg = { ...DEF, ...s.data() }; pinta(); }, mal);
  oye('deudas', 'deudas'); oye('fijos', 'fijos'); oye('metas', 'metas'); oye('mov', 'movs');
}
arranca();
}
