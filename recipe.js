// recipe.js: writes the pattern. Row 1 is the bottom of the picture. Rows are worked flat in ponto baixo (US single crochet, UK double crochet).
import { YARNS } from './pictures.js';
// sts: stitches in 10 cm. cm: yarn in one stitch. per: metres in 100 g. Typical figures; her tension will vary.
export const WEIGHTS = { la: { name: 'Lã média', hook: '4 mm', sts: 17, cm: 2.9, per: 230 }, b4: { name: 'Barbante nº\u00a04', hook: '3 mm', sts: 20, cm: 2.5, per: 170 }, b6: { name: 'Barbante nº\u00a06', hook: '4 mm', sts: 15, cm: 3.3, per: 113 } };
const low = i => YARNS[i].name.toLowerCase(), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1);

export function writeRecipe(grid, { hand = 1 } = {}) {
  const N = grid[0].length, R = grid.length, rows = [], use = {}, first = {}, last = {};
  for (let r = 1; r <= R; r++) { const line = grid[r - 1], order = (r % 2 === 1) === (hand === 1) ? [...line].reverse() : [...line], runs = []; order.forEach((c, k) => { use[c] = (use[c] || 0) + 1; first[c] ??= r; last[c] = r; const q = runs.at(-1); q && q.c === c ? q.n++ : runs.push({ c, n: 1, k }); }); rows.push({ r, runs, front: r % 2 === 1, colours: [...new Set(order)] }); }
  const inRow = (r, c) => rows[r - 1]?.colours.includes(c), steps = [{ kind: 'knot', row: 0 }, { kind: 'chain', row: 0, from: 0, to: N + 1 }];
  for (const w of rows) { w.at = steps.length; w.runs.forEach((q, i) => steps.push({ kind: 'run', row: w.r, run: i, c: q.c, n: q.n, from: w.r * (N + 1) + q.k, to: w.r * (N + 1) + q.k + q.n, next: w.runs[i + 1]?.c ?? rows[w.r]?.runs[0].c }));
    steps.push(w.r < R ? { kind: 'turn', row: w.r, from: w.r * (N + 1) + N, to: (w.r + 1) * (N + 1) } : { kind: 'off', row: w.r, from: w.r * (N + 1) + N, to: (R + 1) * (N + 1) }); w.end = steps.length;
    const join = w.colours.filter(c => first[c] === w.r && w.r > 1), notes = []; if (join.length) notes.push(`${join.length > 1 ? 'Cores novas' : 'Cor nova'} nesta carreira: ${list(join.map(low))}.`);
    if (w.colours.length > 1) notes.push(w.colours.length > 2 ? 'Trabalhe por cima das cores que não estiver usando, para elas ficarem escondidas dentro dos pontos.' : 'Trabalhe por cima da cor que não estiver usando, para ela ficar escondida dentro dos pontos.');
    const gone = w.colours.filter(c => last[c] === w.r && w.r < R); if (gone.length) notes.push(`Última carreira com ${list(gone.map(low))}: corte ${gone.length > 1 ? 'os fios' : 'o fio'} e deixe uma ponta de 15 cm.`);
    const rest = w.colours.filter(c => last[c] > w.r && !inRow(w.r + 1, c)).map(c => { let k = w.r + 1; while (!inRow(k, c)) k++; return [c, k]; }); for (const [c, k] of rest) notes.push(k - w.r > 5 ? `Corte o ${low(c)} por enquanto. Ele volta na carreira ${k}.` : `Deixe o ${low(c)} descansando no avesso. Ele volta na carreira ${k}.`); w.notes = notes; }
  steps.push({ kind: 'ends', row: R + 1 }, { kind: 'done', row: R + 1 });
  return { N, R, rows, steps, use, colours: Object.keys(use).map(Number).sort((a, b) => use[b] - use[a]) };
}
export const rowText = (w, i, one = true) => w.runs.map(q => `${q.n}\u00a0${low(q.c)}`).join(', ');
export function sizes(rec, weight) { const w = WEIGHTS[weight]; return { w: Math.round(rec.N / w.sts * 10), h: Math.round(rec.R * .84 / w.sts * 10), yarn: rec.colours.map(c => { const m = Math.ceil(rec.use[c] * w.cm / 100 * 1.25 + 1.5); return { c, m, g: Math.max(1, Math.round(m / w.per * 100)) }; }) }; }

// The line shown under the 3D view, phase by phase.
export function caption(now, step, rec) {
  const p = now.phase;
  if (now.kind === 'knot') return ['Faça uma argola com o fio, cruzando uma ponta sobre a outra.', 'Puxe uma segunda argola por dentro da primeira.', 'Coloque na agulha e puxe as duas pontas até ficar firme.'][p];
  if (now.kind === 'ch') return ['Passe o fio por cima da agulha. Isso é uma laçada.', 'Puxe o fio por dentro da argola. Pronto, uma correntinha.'][p];
  if (now.kind === 'turn') return ['Faça uma laçada.', 'Puxe por dentro da argola. Esta correntinha sobe para a próxima carreira.', 'Vire o trabalho, como se virasse uma página.'][p];
  if (now.kind === 'off') return ['Corte o fio, deixando uma ponta de uns 15 cm.', 'Puxe a última argola até a ponta do fio passar inteira.'][p];
  const change = step.kind === 'run' && step.next !== undefined && step.next !== step.c && now.k === (step.to - 1) % (rec.N + 1);
  return [now.row === 1 ? (now.k ? 'Enfie a agulha na próxima correntinha.' : 'Enfie a agulha na segunda correntinha a partir da agulha.') : 'Enfie a agulha no próximo ponto, pegando as duas alças de cima.', 'Por trás do trabalho, faça uma laçada.', 'Puxe o fio de volta. Ficam duas argolas na agulha.', change ? `Troca de cor: solte o ${low(step.c)} e faça a laçada com o ${low(step.next)}.` : 'Faça outra laçada.', 'Puxe o fio pelas duas argolas. Pronto, um ponto baixo.'][p];
}
export const yarnName = low;
