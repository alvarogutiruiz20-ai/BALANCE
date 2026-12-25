/* Almacén en este navegador (IndexedDB) y descargas. Nada sale del dispositivo. */
{
const D = new Map(), oyen = new Set(), canal = 'BroadcastChannel' in window ? new BroadcastChannel('mi-balance') : null;
let base = null, cola = 0;
const abre = () => new Promise((ok, no) => { const r = indexedDB.open('mi-balance', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(r.error); });
const carga = () => new Promise((ok, no) => { const t = base.transaction('docs'), s = t.objectStore('docs'), k = s.getAllKeys(), v = s.getAll(); t.oncomplete = () => { D.clear(); k.result.forEach((x, i) => D.set(x, v.result[i])); ok(); }; t.onerror = () => no(t.error); });
const avisa = () => { if (!cola) cola = setTimeout(() => { cola = 0; oyen.forEach(f => f()); }, 15); };
const escribe = fn => new Promise((ok, no) => {
  const t = base.transaction('docs', 'readwrite'); fn(t.objectStore('docs'));
  t.oncomplete = () => { avisa(); canal?.postMessage(1); ok(); }; t.onabort = t.onerror = () => no({ code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'local' });
});
if (canal) canal.onmessage = () => base && carga().then(avisa);
const copia = v => JSON.parse(JSON.stringify(v)), meta = { fromCache: false, hasPendingWrites: false };
const foto = (p, v) => ({ id: p.split('/').pop(), exists: v !== undefined, data: () => v && copia(v), metadata: meta });
const oye = f => { oyen.add(f); setTimeout(f); return () => oyen.delete(f); };
const db = {
  doc: p => ({ set: async v => { v = copia(v); await escribe(s => s.put(v, p)); D.set(p, v); }, delete: async () => { await escribe(s => s.delete(p)); D.delete(p); }, onSnapshot: f => oye(() => f(foto(p, D.get(p)))) }),
  collection: c => ({ onSnapshot: f => oye(() => f({ docs: [...D].filter(([p]) => p.startsWith(c + '/')).map(([p, v]) => foto(p, v)), metadata: meta })) }),
  todo: () => copia(Object.fromEntries(D)),
  sustituye: async docs => { await escribe(s => { s.clear(); for (const p in docs) s.put(docs[p], p); }); D.clear(); for (const p in docs) D.set(p, docs[p]); }
};
const listo = abre().then(b => { base = b; b.onversionchange = () => b.close(); return carga(); }).then(() => db, () => null);
const downloads = { save: async ({ filename, data }) => { const u = URL.createObjectURL(new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { status: 'saved' }; } };
window.almacen = { use: async n => n === 'db' ? listo : n === 'downloads' ? downloads : null };
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') addEventListener('load', () => navigator.serviceWorker?.register('sw.js').catch(() => { }));
}
