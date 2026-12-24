// ui.js: controls, messages and file saving shared by the palette and the prop maker.
export const $ = id => document.getElementById(id), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let sayT; export const say = (t, hold) => { $('msg').textContent = t; $('msg').hidden = false; clearTimeout(sayT); if (!hold) sayT = setTimeout(() => $('msg').hidden = true, 3200); };
export const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'desenho';
export async function save(filename, data) {
  const dl = await Promise.race([window.claude?.use?.('downloads') ?? null, new Promise(r => setTimeout(r, 8000, null))]);
  if (dl) { try { await dl.save({ filename, data }); say('Salvo: ' + filename); } catch (e) { say(e.code === 'declined' ? 'Não foi salvo.' : 'Não deu para salvar aqui. Tente de novo no computador.'); } return; }
  if (window.claude) return say('Não dá para salvar arquivos nesta tela.');
  const a = el('a', { href: URL.createObjectURL(new Blob([data])), download: filename }); a.click(); say('Salvo: ' + filename);
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
export function zip(files) { // stored, not compressed: PNGs already are
  const out = [], dir = []; let at = 0, dl = 0; for (const [name, data] of files) { const n = new TextEncoder().encode(name), b = typeof data === 'string' ? new TextEncoder().encode(data) : data; let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; c = ~c >>> 0;
    const h = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; v.setUint32(0, sig, true); o = 4; if (extra) { v.setUint16(4, 20, true); o = 6; } v.setUint16(o, 20, true); v.setUint16(o + 2, 2048, true); v.setUint16(o + 8, 0x5c21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true); if (extra) v.setUint32(42, at, true); return new Uint8Array(v.buffer); };
    const a = h(0x04034b50), d = h(0x02014b50, true); out.push(a, n, b); dir.push(d, n); at += a.length + n.length + b.length; dl += d.length + n.length; }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, at, true); return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
export const png = c => new Promise(r => c.toBlob(async b => r(new Uint8Array(await b.arrayBuffer())), 'image/png'));
export const makeSlider = (commit, prefix) => (label, o, k, min, max, step, fmt, act) => { const id = prefix + k, out = el('output', { htmlFor: id }), f = () => out.textContent = fmt ? fmt(o[k]) : max <= 1.001 && min >= -1 ? Math.round(o[k] * 100) : o[k], inp = el('input', { type: 'range', id, min, max, step }); inp.value = o[k]; f(); inp.oninput = () => { o[k] = +inp.value; f(); act(true); }; inp.onchange = () => { act(false); commit(); }; return el('div', { className: 'sl' }, el('label', { htmlFor: id, textContent: label }), out, inp); };
export const chips = (label, opts, cur, fn) => el('div', { style: 'display:grid;gap:6px' }, el('div', { className: 'lab', textContent: label }), el('div', { className: 'chips' }, ...opts.map(([v, t]) => { const b = el('button', { textContent: t, onclick: () => fn(v) }); b.setAttribute('aria-pressed', v === cur); return b; })));
// The app's own source files, for the engine exports.
export const engineFiles = names => Promise.all(names.map(async n => { const f = './' + n + '.js', g = async f => { if (window.__files) return window.__files[f]; const r = await fetch(f); if (!r.ok) throw 0; return r.text(); }; return [n + '.js', await g(f)]; }));
