import './ui/styles.css';
import { Game } from './game/Game.js';
import { HUD } from './ui/HUD.js';

async function boot() {
  const loading = document.getElementById('carregando');
  try {
    const hud = new HUD(document.getElementById('hud'));
    const game = await Game.create(document.getElementById('jogo'), hud);
    hud.attach(game);
    game.start();
    window.__murim = game; // acesso para testes automatizados e depuração
    loading.remove();
  } catch (err) {
    console.error(err);
    loading.classList.add('erro');
    loading.querySelector('small').textContent = `Falha ao iniciar: ${err.message}`;
  }
}

boot();
