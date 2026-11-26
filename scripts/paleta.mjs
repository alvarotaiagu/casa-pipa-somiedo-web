// Contraste de las parejas de color de la web (WCAG 2 y APCA). Sale con 1 si alguna no llega a su mínimo.
//   node scripts/paleta.mjs
// Lee los valores de css/base.css (no se copian a mano). APCA: |Lc| ≥ 60 texto normal, ≥ 45 grande, ≥ 75 preferible.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
const V = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const L = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const wcag = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function apca(texto, fondo) {
  const Y = (h) => { const [r, g, b] = rgb(h).map((c) => c ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const yt = Y(texto), yf = Y(fondo);
  let c;
  if (yf > yt) { c = (yf ** 0.56 - yt ** 0.57) * 1.14; c = c < 0.1 ? 0 : c - 0.027; }
  else { c = (yf ** 0.65 - yt ** 0.62) * 1.14; c = c > -0.1 ? 0 : c + 0.027; }
  return c * 100;
}
// [texto, fondo, mínimo WCAG, mínimo |Lc| APCA, uso]
const PAREJAS = [
  ['texto', 'fondo', 7, 75, 'texto de la página'],
  ['texto-suave', 'fondo', 4.5, 60, 'secundario'],
  ['texto-tenue', 'fondo', 4.5, 45, 'pies y notas (pequeños)'],
  ['marca-texto', 'fondo', 4.5, 60, 'oro como texto'],
  ['acento-texto', 'fondo', 4.5, 60, 'granate como texto (Al Ablugo)'],
  ['texto-suave', 'superficie', 4.5, 60, 'secundario en cajas'],
  ['texto-tenue', 'superficie', 4.5, 45, 'notas en cajas'],
  ['acento-texto', 'acento-fondo', 4.5, 60, 'granate claro en caja granate'],
  ['sobre-marca', 'marca', 7, 60, 'botón de oro (oscuro: el de más |Lc| sobre este oro)'],
  ['sobre-acento', 'acento', 4.5, 60, 'botón granate'],
  ['amarillo', 'acento', 4.5, 60, 'rótulo de Al Ablugo (letra grande)'],
  ['texto', 'superficie-2', 7, 75, 'texto en el mando y el aviso de cookies'],
  ['marca', 'fondo', 3, 45, 'trazos del dibujo y foco (no texto: 3:1)'],
];
let malas = 0;
console.log('pareja'.padEnd(44), 'WCAG'.padStart(6), 'APCA'.padStart(7), ' uso');
for (const [t, f, minW, minA, uso] of PAREJAS) {
  const w = wcag(V[t], V[f]), a = apca(V[t], V[f]);
  const ok = w >= minW && Math.abs(a) >= minA;
  if (!ok) malas++;
  console.log(`${(t + ' sobre ' + f).padEnd(44)} ${w.toFixed(2).padStart(6)} ${a.toFixed(1).padStart(7)}  ${uso}${ok ? '' : '   ← NO LLEGA'}`);
}
// el texto sobre el botón: con APCA se elige el de más |Lc| (memoria: texto sobre el acento)
for (const f of ['marca', 'acento']) {
  const a1 = Math.abs(apca('#FFFFFF', V[f])), a2 = Math.abs(apca(V['sobre-marca'], V[f]));
  console.log(`sobre ${f}: blanco Lc ${a1.toFixed(1)} · oscuro Lc ${a2.toFixed(1)} → ${a1 > a2 ? 'blanco' : 'oscuro'}`);
}
process.exit(malas ? 1 : 0);
