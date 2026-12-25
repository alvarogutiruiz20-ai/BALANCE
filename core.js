/* Mi Balance: cálculos puros, sin pantalla. Los importes son céntimos enteros con signo.
   Movimiento: {id,f:fecha,t:tipo,c:céntimos,d:descripción,k:categoría,l:lugar,m:método,op,r:revisar,x:extraordinario,
   e:evento,n:nota,o:id_origen,ts:creado,fj:id del pago fijo,fk:fecha prevista,tc y m2:traspaso} */
(function (g) {
  const C = {};
  const pad = n => String(n).padStart(2, '0');
  const U = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const I = t => new Date(t).toISOString().slice(0, 10);

  // ---------- fechas (cadenas AAAA-MM-DD) ----------
  C.iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  C.hoy = (d = new Date()) => C.iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  C.mas = (s, n) => I(U(s) + n * 864e5);
  C.dif = (a, b) => Math.round((U(b) - U(a)) / 864e5);
  C.masMes = (s, n, dia) => {
    let [y, m, d] = s.split('-').map(Number); d = dia || d;
    const t = y * 12 + m - 1 + n; y = Math.floor(t / 12); m = t % 12;
    return C.iso(y, m + 1, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()));
  };
  C.dow = s => (new Date(U(s)).getUTCDay() + 6) % 7; // 0 = lunes
  C.iniMes = s => s.slice(0, 8) + '01';
  C.finMes = s => C.mas(C.masMes(C.iniMes(s), 1), -1);
  C.valida = s => /^\d{4}-\d\d-\d\d$/.test(s) && I(U(s)) === s;
  const MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
  const DIA = 'lunes martes miércoles jueves viernes sábado domingo'.split(' ');
  C.MES = MES; C.DIA = DIA;
  C.dma = s => s.split('-').reverse().join('/');
  C.mesTxt = s => `${MES[+s.slice(5, 7) - 1]} de ${s.slice(0, 4)}`;
  C.mesCorto = s => `${MES[+s.slice(5, 7) - 1].slice(0, 3)} ${s.slice(2, 4)}`;
  C.diaTxt = (s, hoy) => s === hoy ? 'Hoy' : s === C.mas(hoy, -1) ? 'Ayer' : s === C.mas(hoy, 1) ? 'Mañana'
    : `${DIA[C.dow(s)]}, ${+s.slice(8)} de ${MES[+s.slice(5, 7) - 1]}${s.slice(0, 4) === hoy.slice(0, 4) ? '' : ' de ' + s.slice(0, 4)}`.replace(/^./, x => x.toUpperCase());

  // ---------- textos e importes ----------
  C.norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  C.num = c => { const a = Math.abs(c), e = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+$)/g, '.'); return e + ',' + pad(a % 100); };
  C.eur = (c, signo) => (c < 0 ? '−' : signo && c > 0 ? '+' : '') + C.num(c) + '\u00a0€';
  C.pct = x => (Math.round(x * 10) / 10).toString().replace('.', ',') + '\u00a0%';
  C.cent = v => Math.sign(v) * Math.round((Math.abs(v) + 1e-9) * 100);
  // Calculadora: + − × ÷ y paréntesis. Devuelve céntimos, o null si no es válida.
  C.calc = txt => {
    const s = String(txt || '').replace(/[×x]/gi, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-').replace(/[€\s]/g, '');
    if (!s || /[^\d.,+\-*/()]/.test(s)) return null;
    let i = 0;
    const num = () => {
      const m = /^[\d.,]+/.exec(s.slice(i)); if (!m) throw 0;
      i += m[0].length; let t = m[0];
      t = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
      if (!/^\d*\.?\d*$/.test(t) || t === '.') throw 0;
      return Number(t);
    };
    const fac = () => { if (s[i] === '-') { i++; return -fac(); } if (s[i] === '+') { i++; return fac(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; } return num(); };
    const mul = () => { let v = fac(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], w = fac(); if (o === '/' && w === 0) throw 0; v = o === '*' ? v * w : v / w; } return v; };
    const sum = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = mul(); v = o === '+' ? v + w : v - w; } return v; };
    try { const v = sum(); return i === s.length && isFinite(v) ? C.cent(v) : null; } catch { return null; }
  };
  C.esOp = t => /[+*/×÷(]|\d\s*[-−]/.test(String(t || ''));

  // ---------- libro completo ----------
  // Una deuda pendiente mueve el saldo pero no es ingreso ni gasto: se ve como préstamo.
  C.libro = (movs, deudas) => {
    const v = [];
    for (const x of deudas) {
      const d = (x.c > 0 ? 'Prestado a ' : 'Me ha prestado ') + (x.p || 'alguien') + (x.d ? `: ${x.d}` : '');
      v.push({ id: x.id + '~1', de: x.id, f: x.f, t: 'prestamo', c: -x.c, d, m: x.m || '', ts: x.ts || 0 });
      if (x.s) v.push({ id: x.id + '~2', de: x.id, f: x.s.f, t: 'prestamo', c: x.c, d: (x.c > 0 ? 'Me devuelve ' : 'Devuelvo a ') + (x.p || 'alguien'), m: x.s.m || '', ts: x.s.ts || 0 });
    }
    return movs.concat(v).sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : (b.ts || 0) - (a.ts || 0) || (a.id < b.id ? 1 : -1));
  };
  C.saldo = L => L.reduce((s, m) => s + m.c, 0);
  C.est = m => m.t === 'ingreso' || m.t === 'gasto';
  C.cuentas = (L, q) => {
    if (!q) return null;
    let ef = q.ef, ba = q.ba;
    const pon = (m, c) => { if (m === 'Efectivo') ef += c; else if (m) ba += c; };
    for (const m of L) if ((m.ts || 0) > q.ts) { if (m.t === 'traspaso') { pon(m.m, -m.tc); pon(m.m2, m.tc); } else pon(m.m, m.c); }
    return { ef, ba, resto: C.saldo(L) - ef - ba };
  };
  const suma = (o, k, c) => { o[k] = (o[k] || 0) + c; };
  C.orden = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  C.resumen = (L, a, b, sinX) => {
    const r = { ing: 0, gas: 0, n: 0, cat: {}, lug: {}, ori: {}, dia: {}, mes: {}, gastos: [] };
    for (const m of L) {
      if (!C.est(m) || m.f < a || m.f > b || (sinX && m.x)) continue;
      const k = m.f.slice(0, 7); r.n++;
      r.mes[k] = r.mes[k] || { i: 0, g: 0, p: 0 };
      if (m.t === 'ingreso') { r.ing += m.c; r.mes[k].i += m.c; suma(r.ori, m.d || 'Sin origen', m.c); }
      else {
        const c = -m.c; r.gas += c; r.mes[k].g += c; if (c < 500) r.mes[k].p += c;
        suma(r.cat, m.k || 'Sin categoría', c); suma(r.lug, m.l || 'Sin lugar', c); suma(r.dia, m.f, c); r.gastos.push(m);
      }
    }
    return r;
  };
  C.serie = (L, a, b) => {
    const d = {}; let s = 0;
    for (const m of L) if (m.f < a) s += m.c; else if (m.f <= b) suma(d, m.f, m.c);
    const o = []; for (let f = a; f <= b; f = C.mas(f, 1)) { s += d[f] || 0; o.push({ f, v: s }); }
    return o;
  };
  C.periodo = (tipo, ref, hoy, L, da, db) => {
    let a, b, t, pa, pb;
    if (tipo === 'mes') { a = C.iniMes(ref); b = C.finMes(ref); t = C.mesTxt(a); pa = C.masMes(a, -1); pb = C.mas(a, -1); }
    else if (tipo === 'tri') { const m = +ref.slice(5, 7); a = C.iso(+ref.slice(0, 4), m - (m - 1) % 3, 1); b = C.mas(C.masMes(a, 3), -1); t = `${C.mesCorto(a)} a ${C.mesCorto(b)}`; pa = C.masMes(a, -3); pb = C.mas(a, -1); }
    else if (tipo === 'curso') { const y = +ref.slice(0, 4) - (+ref.slice(5, 7) < 9 ? 1 : 0); a = C.iso(y, 9, 1); b = C.iso(y + 1, 8, 31); t = `Curso ${y}-${pad((y + 1) % 100)}`; pa = C.iso(y - 1, 9, 1); pb = C.iso(y, 8, 31); }
    else if (tipo === 'todo') { a = L.length ? L[L.length - 1].f : hoy; b = L.length && L[0].f > hoy ? L[0].f : hoy; t = 'Todo'; }
    else { a = da || C.iniMes(hoy); b = db || hoy; if (a > b) [a, b] = [b, a]; t = `${C.dma(a)} a ${C.dma(b)}`; const n = C.dif(a, b) + 1; pb = C.mas(a, -1); pa = C.mas(pb, 1 - n); }
    const curso = b >= hoy && a <= hoy && tipo !== 'todo' && tipo !== 'rango';
    const fin = b > hoy && a <= hoy ? hoy : b;
    if (curso && pa) { const q = C.mas(pa, C.dif(a, hoy)); if (q < pb) pb = q; }
    return { a, b, fin, t, pa, pb, curso };
  };
  C.semana = (r, a, b) => {
    const o = { lj: 0, vd: 0, nlj: 0, nvd: 0 };
    for (let f = a; f <= b; f = C.mas(f, 1)) { const k = C.dow(f) < 4 ? 'lj' : 'vd'; o['n' + k]++; o[k] += r.dia[f] || 0; }
    return { lj: o.nlj ? Math.round(o.lj / o.nlj) : 0, vd: o.nvd ? Math.round(o.vd / o.nvd) : 0 };
  };

  // ---------- previsión ----------
  C.ritmo = (L, hoy) => {
    const p = L.length ? L[L.length - 1].f : hoy, a = C.mas(hoy, -29), ini = p > a ? p : a, dias = Math.max(1, C.dif(ini, hoy) + 1);
    let t = 0; for (const m of L) if (m.t === 'gasto' && m.f >= ini && m.f <= hoy && !m.x && !m.fj) t -= m.c;
    return { total: t, dias, dia: Math.round(t / dias) };
  };
  C.PASO = { semana: 'Cada semana', mes: 'Cada mes', tri: 'Cada 3 meses', ano: 'Cada año' };
  C.ocurre = (x, hasta) => {
    const o = []; const n = { mes: 1, tri: 3, ano: 12 }[x.cada];
    for (let i = 0; i < 600; i++) { const f = n ? C.masMes(x.ini, i * n) : C.mas(x.ini, i * 7); if (f > hasta) break; o.push(f); }
    return o;
  };
  C.pendientes = (fijos, movs, hasta) => {
    const h = new Set(movs.filter(m => m.fj).map(m => m.fj + '|' + m.fk)), o = [];
    for (const x of fijos) if (!x.baja) for (const f of C.ocurre(x, hasta)) if (!h.has(x.id + '|' + f) && !(x.om || {})[f]) o.push({ x, f });
    return o.sort((a, b) => a.f < b.f ? -1 : 1);
  };
  C.dura = (libre, ritmo, pend, hoy) => {
    if (ritmo <= 0 && !pend.length) return null;
    let s = libre; for (const p of pend) if (p.f <= hoy) s -= p.x.c;
    if (s < 0) return { f: hoy, ya: true };
    for (let i = 1; i <= 730; i++) { const f = C.mas(hoy, i); s -= ritmo; for (const p of pend) if (p.f === f) s -= p.x.c; if (s < 0) return { f: C.mas(f, -1) }; }
    return null;
  };
  C.repetidos = (movs, fijos, no) => {
    const g = {}, ya = new Set(fijos.map(x => C.norm(x.d)).concat(no || []));
    for (const m of movs) if (m.t === 'gasto' && !m.fj && m.k !== 'Comida' && -m.c >= 500 && m.d) (g[C.norm(m.d)] = g[C.norm(m.d)] || []).push(m);
    const o = [];
    for (const [k, v] of Object.entries(g)) {
      if (ya.has(k) || v.length < 2) continue;
      v.sort((a, b) => a.f < b.f ? -1 : 1);
      const im = v.map(m => -m.c), okI = Math.max(...im) <= Math.min(...im) * 1.1;
      const okF = v.every((m, i) => !i || (C.dif(v[i - 1].f, m.f) >= 20 && C.dif(v[i - 1].f, m.f) <= 70));
      if (okI && okF) o.push({ k, m: v[v.length - 1], n: v.length });
    }
    return o;
  };
  C.extra = movs => {
    const g = {}; for (const m of movs) if (m.t === 'gasto' && !m.fj) (g[m.k || ''] = g[m.k || ''] || []).push(-m.c);
    const med = v => { v = [...v].sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    return movs.filter(m => m.t === 'gasto' && !m.x && !m.xn && -m.c >= 5000 && -m.c >= 4 * med(g[m.k || '']));
  };
  C.revisar = movs => {
    const v = {}, o = new Map();
    for (const m of movs) {
      if (m.r) o.set(m.id, m.n || 'Marcado para revisar');
      else if (m.t === 'gasto' && !m.k) o.set(m.id, 'Sin categoría');
      if (!C.est(m)) continue;
      const k = [m.f, m.c, C.norm(m.d)].join('|');
      if (v[k] && !m.nd) { if (!o.has(m.id)) o.set(m.id, 'Posible duplicado'); } v[k] = 1;
    }
    return o;
  };
  C.notas = (L, hoy, presup) => {
    const o = [], ya = new Set(), p = C.periodo('mes', hoy, hoy, L), a = C.resumen(L, p.a, hoy), b = C.resumen(L, p.pa, p.pb);
    for (const [k, l] of Object.entries(presup || {})) if (l > 0 && (a.cat[k] || 0) >= l * .8) { const g = a.cat[k]; ya.add(k); o.push({ w: 9, t: g > l ? `Te has pasado ${C.eur(g - l)} del límite de ${k}.` : `Llevas el ${Math.round(g / l * 100)} % del límite de ${k}.` }); }
    if (b.n >= 3) for (const k of new Set([...Object.keys(a.cat), ...Object.keys(b.cat)])) {
      const x = a.cat[k] || 0, y = b.cat[k] || 0, d = x - y;
      if (!ya.has(k) && y >= 500 && Math.abs(d) >= 1000 && Math.abs(d) / y >= .2) o.push({ w: Math.abs(d) / 1000, t: `En ${k} llevas ${C.eur(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que el mes pasado a estas alturas.` });
    }
    const ch = a.gastos.filter(m => -m.c < 500), s = ch.reduce((t, m) => t - m.c, 0);
    if (ch.length >= 4) o.push({ w: 1, t: `${ch.length} gastos de menos de 5 € suman ${C.eur(s)} este mes.` });
    const top = C.orden(a.cat)[0];
    if (top && a.gas > 0 && a.n >= 4) o.push({ w: .5, t: `${top[0]} es lo que más pesa este mes: ${Math.round(top[1] / a.gas * 100)} % de tus gastos.` });
    return o.sort((x, y) => y.w - x.w).slice(0, 3).map(x => x.t);
  };

  // ---------- entrada rápida ----------
  C.similar = (movs, txt, tipo) => {
    const q = C.norm(txt); if (!q) return [];
    const g = {};
    for (const m of movs) { if (!C.est(m) || (tipo && m.t !== tipo) || !m.d) continue; const k = C.norm(m.d); if (!k.includes(q)) continue; const e = g[k] = g[k] || { d: m.d, t: m.t, n: 0, k: {}, l: {}, i: {}, u: '', m: '' }; e.n++; if (m.k) suma(e.k, m.k, 1); if (m.l) suma(e.l, m.l, 1); suma(e.i, Math.abs(m.c), 1); if (m.f >= e.u) { e.u = m.f; e.uc = Math.abs(m.c); if (m.m) e.m = m.m; } }
    return Object.entries(g).map(([k, e]) => { const i = C.orden(e.i)[0]; return { d: e.d, t: e.t, n: e.n, k: (C.orden(e.k)[0] || [''])[0], l: (C.orden(e.l)[0] || [''])[0], c: i[1] > 1 ? +i[0] : e.uc, m: e.m, p: (k === q ? 1e4 : k.startsWith(q) ? 1e3 : 0) + e.n }; }).sort((a, b) => b.p - a.p);
  };
  C.rapida = (txt, hoy, movs) => {
    let s = ' ' + txt.trim() + ' ', r = { t: 'gasto', f: hoy, m: '' };
    const quita = (re, fn) => { const m = re.exec(s); if (m) { s = s.replace(m[0], ' '); fn(m); } return !!m; };
    quita(/\s(anteayer|antes de ayer)(?=\s)/i, () => r.f = C.mas(hoy, -2)) || quita(/\sayer(?=\s)/i, () => r.f = C.mas(hoy, -1)) || quita(/\shoy(?=\s)/i, () => 0)
      || quita(/\s(?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, m => { let y = m[3] ? +m[3] : +hoy.slice(0, 4); if (y < 100) y += 2000; let f = C.iso(y, +m[2], +m[1]); if (!m[3] && f > hoy) f = C.iso(y - 1, +m[2], +m[1]); if (C.valida(f)) r.f = f; })
      || quita(/\s(?:el )?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=\s)/i, m => { const d = DIA.findIndex(x => C.norm(x) === C.norm(m[1])); r.f = C.mas(hoy, -(((C.dow(hoy) - d + 6) % 7) + 1)); });
    quita(/\s(?:en |con |por )?(efectivo|bizum|tarjeta)(?=\s)/i, m => r.m = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase());
    quita(/\s(ingreso|cobro|me (?:da|han dado|ha dado|dieron|dio))(?=\s)/i, () => r.t = 'ingreso');
    quita(/\s\+(?=\d)/, () => r.t = 'ingreso');
    quita(/\s([\d(][\d.,+\-*/()×÷]*)\s*(?:€|euros?|eur)?(?=\s)/i, m => { const c = C.calc(m[1]); if (c != null) { r.c = c; r.op = m[1]; } });
    r.d = s.replace(/\s+/g, ' ').trim().replace(/^(?:en|de|por|el|la)\s+/i, '');
    const h = C.similar(movs, r.d, r.t)[0]; if (h) { r.k = h.k; r.l = h.l; if (C.norm(h.d) === C.norm(r.d)) r.d = h.d; if (r.c == null) r.c = h.c; }
    r.d = r.d.replace(/^./, x => x.toUpperCase());
    return r;
  };

  // ---------- CSV ----------
  C.COL = 'fecha,tipo,importe,descripcion,categoria,lugar,metodo,operacion_original,revisar,nota,id_origen,extraordinario,evento,traspaso_importe,traspaso_a'.split(',');
  C.TIPOS = { gasto: 'Gasto', ingreso: 'Ingreso', saldo_inicial: 'Saldo inicial', ajuste: 'Ajuste', traspaso: 'Traspaso', prestamo: 'Préstamo' };
  const dec = c => (c < 0 ? '-' : '') + Math.floor(Math.abs(c) / 100) + '.' + pad(Math.abs(c) % 100);
  C.dec = dec;
  C.fila = m => [m.f, m.t, dec(m.c), m.d || '', m.k || '', m.l || '', m.m || '', m.op || '', m.r ? 'si' : 'no', m.n || '', m.o || m.id, m.x ? 'si' : 'no', m.e || '', m.tc ? dec(m.tc) : '', m.m2 || ''];
  C.aCsv = L => '\ufeff' + [C.COL, ...L.map(C.fila)].map(r => r.map(v => /[",\n\r]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\r\n') + '\r\n';
  C.leeCsv = txt => {
    txt = txt.replace(/^\ufeff/, ''); const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const R = []; let r = [], c = '', q = false;
    for (let i = 0; i < txt.length; i++) { const x = txt[i]; if (q) { if (x === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); R.push(r); r = []; c = ''; } else c += x; }
    if (c || r.length) { r.push(c); R.push(r); }
    return R.filter(x => x.some(v => v.trim()));
  };
  C.importa = (txt, movs) => {
    const R = C.leeCsv(txt), h = (R.shift() || []).map(x => C.norm(x)), ya = new Set(); movs.forEach(m => { ya.add(m.id); if (m.o) ya.add(m.o); });
    const o = { ok: [], dup: 0, err: [], n: R.length };
    if (!h.includes('fecha') || !h.includes('tipo') || !h.includes('importe')) { o.err.push('Faltan las columnas fecha, tipo o importe.'); return o; }
    R.forEach((r, i) => {
      const v = k => (r[h.indexOf(k)] || '').trim(), t = v('tipo'), f = v('fecha'), imp = v('importe').replace(',', '.');
      if (!C.valida(f)) return o.err.push(`Fila ${i + 2}: fecha «${f}» no válida.`);
      if (!C.TIPOS[t]) return o.err.push(`Fila ${i + 2}: tipo «${t}» desconocido.`);
      if (!/^-?\d+(\.\d+)?$/.test(imp)) return o.err.push(`Fila ${i + 2}: importe «${v('importe')}» no válido.`);
      let c = C.cent(+imp); if (t === 'gasto') c = -Math.abs(c); if (t === 'ingreso') c = Math.abs(c);
      const id = v('id_origen') || [f, t, c, C.norm(v('descripcion')), i].join('-');
      if (ya.has(id)) return o.dup++; ya.add(id);
      const m = { f, t, c, d: v('descripcion'), k: v('categoria'), l: v('lugar'), m: v('metodo'), op: v('operacion_original'), n: v('nota'), e: v('evento'), o: id, ts: 0 };
      if (v('revisar') === 'si') m.r = true; if (v('extraordinario') === 'si') m.x = true;
      if (t === 'traspaso') { m.tc = C.cent(+v('traspaso_importe') || 0); m.m2 = v('traspaso_a'); }
      for (const k in m) if (m[k] === '') delete m[k];
      o.ok.push({ id: 'i-' + C.norm(id).replace(/[^a-z0-9_-]+/g, '-').slice(0, 120), m });
    });
    return o;
  };
  g.C = C; if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
