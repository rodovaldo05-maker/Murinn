// Teste de fumaça no navegador: carrega o build, joga alguns segundos e captura telas.
// Uso: npx vite preview --port 4173 & node tests/e2e/jogar.mjs <pasta-de-saida>
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const out = process.argv[2] ?? '.';
const url = process.env.URL ?? 'http://localhost:4173/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 600 }, deviceScaleFactor: 1 });
const erros = [];
page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });

await page.goto(url);
await page.waitForFunction(() => window.__murim, null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/01_inicio.png` });

const estado = () => page.evaluate(() => {
  const g = window.__murim;
  const p = g.player;
  return {
    pos: [p.pos.x.toFixed(2), p.pos.y.toFixed(2), p.pos.z.toFixed(2)], state: p.state, hp: Math.round(p.hp), qi: Math.round(p.qi),
    progresso: g.state.cultivo.progresso.toFixed(2), estagio: g.state.cultivo.estagio, fps: g.fps,
    boneco: g.state.missoes.treino_patio.progresso,
  };
});
console.log('inicio', await estado());

// Andar para a frente (rumo aos bonecos) e atacar.
await page.keyboard.down('KeyW');
await page.waitForTimeout(1600);
await page.keyboard.up('KeyW');
console.log('apos andar', await estado());
for (let i = 0; i < 9; i++) {
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(260);
}
await page.screenshot({ path: `${out}/02_ataque.png` });
console.log('apos atacar', await estado());

// Técnicas 1 a 4.
for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) {
  await page.keyboard.press(k);
  await page.waitForTimeout(450);
}
await page.screenshot({ path: `${out}/03_tecnicas.png` });
console.log('apos tecnicas', await estado());

// Pulo.
await page.keyboard.press('Space');
await page.waitForTimeout(250);
const noAr = await estado();
await page.waitForTimeout(900);
console.log('pulo', noAr.pos[1], '->', (await estado()).pos[1]);

// Menus.
for (const tab of ['bolsa', 'equipamento', 'cultivo', 'meridianos', 'elementos', 'tecnicas', 'missoes', 'mapa', 'config']) {
  await page.evaluate((t) => window.__murim.ui.openMenu(t), tab);
  await page.waitForTimeout(250);
  if (['bolsa', 'equipamento', 'cultivo', 'missoes', 'mapa'].includes(tab)) await page.screenshot({ path: `${out}/menu_${tab}.png` });
}
await page.evaluate(() => window.__murim.ui.menu.close());

// Ir até os bandidos e lutar (teleporte de teste, como no laboratório).
await page.evaluate(() => {
  const g = window.__murim;
  g.physics.teleportCharacter(g.player.ch, 15, 0.2, -11);
  g.player.pos.set(15, 0.2, -11);
});
await page.waitForTimeout(1500);
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(240);
}
await page.screenshot({ path: `${out}/04_bandidos.png` });
console.log('combate', await estado());

// Meditação longe dos inimigos.
await page.evaluate(() => {
  const g = window.__murim;
  g.physics.teleportCharacter(g.player.ch, 0, 0.2, 22);
  g.player.pos.set(0, 0.2, 22);
});
await page.waitForTimeout(800);
await page.keyboard.press('KeyM');
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/05_meditacao.png` });
console.log('meditacao', await estado());

console.log('ERROS:', erros.length ? erros : 'nenhum');
await browser.close();
process.exit(erros.length ? 1 : 0);
