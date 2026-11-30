// Divisor dos caminhos de treino (Físico · Corporal · Alma): abas com nível, barra de
// experiência, bônus acumulados e os exercícios próprios de cada caminho.
// Usado no seletor do botão Treinar e na aba "Treinos" do menu.
import { CAMINHOS, EXERCICIOS, EXTERNOS, maxNivel, tituloNivel, xpParaProximo } from '../game/TrainingPaths.js';
import { bloqueioExercicio } from '../game/Training.js';

const icon = (id) => `icons/${id}.png`;
const ROTULO = { ataque: 'Ataque', folegoMax: 'Fôlego máx.', agilidade: 'Agilidade', defesa: 'Defesa', vidaMax: 'Vida máx.', qiMax: 'Qi máx.', regenQi: 'Regeneração de Qi', danoTecnica: 'Dano de técnicas' };
const fmt = (attr, v) => (attr === 'danoTecnica' ? `+${Math.round(v * 100)}%` : attr === 'regenQi' ? `+${v.toFixed(1)}/s` : `+${Math.round(v)}`);

function custo(def) {
  const c = [];
  if (def.folego) c.push(`${def.folego} fôlego`);
  if (def.qi) c.push(`${def.qi} Qi`);
  if (def.vida) c.push(`${def.vida} vida`);
  if (def.item) c.push(`${def.item[1]} erva`);
  return c.length ? c.join(' · ') : 'sem custo';
}

/** Monta o divisor. onStart(id) é chamado ao tocar num exercício. */
export function buildTrainingPanel(game, { aba = 'fisico', onStart }) {
  const root = document.createElement('div');
  root.className = 'caminhos-treino';
  const estado = game.state.treino;

  const render = (atual) => {
    root.innerHTML = '';
    root.dataset.caminho = atual;
    const nav = document.createElement('nav');
    nav.className = 'caminhos-abas';
    for (const [id, c] of Object.entries(CAMINHOS)) {
      const b = document.createElement('button');
      b.dataset.caminho = id;
      b.className = id === atual ? 'ativa' : '';
      b.style.setProperty('--cor', c.cor);
      b.innerHTML = `<img src="${icon(c.icone)}" alt=""><span>${c.nome.replace('Treinamento ', '').replace('Treino da ', '')}</span><em>Nv ${estado[id].nivel}</em>`;
      b.onclick = () => render(id);
      nav.appendChild(b);
    }
    root.appendChild(nav);

    const c = CAMINHOS[atual];
    const s = estado[atual];
    const max = maxNivel(atual);
    const prox = s.nivel >= max ? 0 : xpParaProximo(s.nivel);
    const pct = s.nivel >= max ? 100 : Math.min(100, (s.xp / prox) * 100);
    const bonus = Object.entries(c.bonusPorNivel).map(([a, v]) => `<li>${ROTULO[a]} <b>${fmt(a, v * (s.nivel - 1))}</b> <small>(${fmt(a, v)}/nível)</small></li>`).join('');
    const cab = document.createElement('div');
    cab.className = 'caminho-cabecalho';
    cab.style.setProperty('--cor', c.cor);
    cab.innerHTML = `<div class="titulo"><b>${c.nome}</b><span>Nível ${s.nivel}/${max} · ${tituloNivel(atual, s.nivel)}</span></div>
      <div class="trilho"><i style="width:${pct}%"></i></div>
      <small class="xp">${s.nivel >= max ? 'Nível máximo' : `${Math.floor(s.xp)} / ${prox} exp · próximo: ${tituloNivel(atual, s.nivel + 1)}`}</small>
      <p>${c.descricao}</p><ul class="bonus">${bonus}</ul>`;
    root.appendChild(cab);

    const lista = document.createElement('div');
    lista.className = 'exercicios';
    const pl = game.player;
    for (const [id, def] of Object.entries(EXERCICIOS)) {
      if (def.caminho !== atual) continue;
      const bloqueio = bloqueioExercicio(def, pl, game.state.inventario);
      const b = document.createElement('button');
      b.className = `btn-treino${bloqueio ? ' bloqueado' : ''}`;
      b.dataset.treino = id;
      b.innerHTML = `<img src="${icon(def.icone)}" alt=""><span><b>${def.nome}</b><small>${custo(def)} · ${def.xp} exp/rep</small>${bloqueio ? `<small class="motivo">${bloqueio}</small>` : ''}</span>`;
      b.onclick = () => onStart(id);
      lista.appendChild(b);
    }
    for (const def of Object.values(EXTERNOS)) {
      if (def.caminho !== atual) continue;
      const d = document.createElement('div');
      d.className = 'externo';
      d.innerHTML = `<img src="${icon(def.icone)}" alt=""><span><b>${def.nome}</b><small>${def.detalhe}</small></span>`;
      lista.appendChild(d);
    }
    root.appendChild(lista);
  };
  render(aba);
  return root;
}
