// Verifica que o ataque básico alterna os golpes do combo (toques em ritmos diferentes e botão segurado).
// Uso: npx vite preview --port 4173 & node tests/e2e/combo.mjs
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 900, height: 420 } });
await p.goto(process.env.URL ?? 'http://localhost:4173/');
await p.waitForFunction(() => window.__murim, null, { timeout: 30000 });
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForFunction(() => window.__murim, null, { timeout: 30000 });
await p.waitForTimeout(800);
await p.evaluate(() => {
  const pl = window.__murim.player;
  window.__golpes = [];
  const orig = pl.startAttack.bind(pl);
  pl.startAttack = function () { const antes = this.attack; orig(); if (this.attack && this.attack !== antes) window.__golpes.push(this.attack.data.golpe); };
});
let falhas = 0;
// A ordem tem de seguir o combo; toques mais rápidos que os golpes não acumulam fila (só um fica
// guardado), então pode sair um golpe a menos. Exige pelo menos `minimo` golpes na ordem certa.
const confere = async (nome, esperado, minimo = esperado.length) => {
  const g = await p.evaluate(() => window.__golpes);
  const ok = g.length >= minimo && g.every((x, i) => x === esperado[i % esperado.length]);
  if (!ok) falhas++;
  console.log(ok ? 'OK ' : 'FALHOU', nome, g.join(' → '));
  await p.evaluate(() => { window.__golpes = []; });
  await p.waitForTimeout(900);
};
const ESPADA = ['horizontal', 'reverso', 'ascendente', 'descendente', 'estocada'];
for (const ms of [180, 380]) {
  for (let i = 0; i < 5; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(ms); }
  await p.waitForTimeout(900);
  await confere(`espada, toques a cada ${ms} ms`, ESPADA, ms < 300 ? 4 : 5);
}
await p.keyboard.down('KeyJ'); await p.waitForTimeout(2600); await p.keyboard.up('KeyJ');
await p.waitForTimeout(900);
await confere('espada, botão segurado', ESPADA, 4);
await p.keyboard.press('KeyZ'); await p.waitForTimeout(500);
await p.evaluate(() => { window.__golpes = []; });
for (let i = 0; i < 6; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(250); }
await p.waitForTimeout(900);
await confere('punhos (Tigre)', ['jab', 'direto', 'cotovelada', 'gancho', 'ombrada'], 5);
// Cada estilo de luta e cada arma têm o próprio combo.
const estilo = async (nome, prep, esperado) => {
  await p.evaluate(prep);
  await p.waitForTimeout(700);
  await p.evaluate(() => { window.__golpes = []; window.__estados = []; const pl = window.__murim.player; pl.qi = 999; pl.invuln = 999; const set = pl.setState.bind(pl); pl.setState = (s) => { window.__estados.push(s); set(s); }; });
  for (let i = 0; i < esperado.length + 1; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(260); }
  await p.waitForTimeout(900);
  await confere(nome, esperado, esperado.length);
  console.log('   estados:', await p.evaluate(() => [...new Set(window.__estados)].join(',')));
};
await estilo('punhos (Garça)', () => { window.__murim.state.estiloPunho = 'garca'; }, ['chute_baixo', 'chute_frontal', 'chute_alto', 'rasteira', 'chute_giratorio']);
await estilo('punhos (Urso)', () => { window.__murim.state.estiloPunho = 'urso'; }, ['empurrao', 'joelhada', 'cotovelada_desc', 'pisao', 'projecao']);
await estilo('lança', () => { const g = window.__murim; g.state.inventario.equipado.arma = 'arma_lanca'; g.player.recalcStats(); g.player.setPostura('arma'); }, ['ln_estocada', 'ln_alta', 'ln_varredura', 'ln_giro', 'ln_investida']);
await estilo('sabre', () => { const g = window.__murim; g.state.inventario.equipado.arma = 'arma_sabre'; g.player.recalcStats(); }, ['sb_diagonal', 'sb_baixo', 'sb_giro', 'sb_esmagar']);
await estilo('selo', () => { window.__murim.player.setPostura('selo'); }, ['selo_d', 'selo_e', 'selo_duplo']);
await b.close();
process.exit(falhas ? 1 : 0);
