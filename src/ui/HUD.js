// HUD da tela de jogo (referência: barras no canto superior esquerdo, minimapa, barra de técnicas,
// joystick e grupo de ações). Todo botão dispara uma ação real do InputRouter ou abre um painel.
import skills from '../data/skills.json';
import { ITEMS } from '../inventory/Inventory.js';
import { progressNeeded, REALMS } from '../cultivation/Cultivation.js';
import { Menu } from './Menu.js';

const icon = (id) => `icons/${id}.png`;
const el = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

export class HUD {
  constructor(root) {
    this.root = root;
    // Números de dano ficam fora da HUD escalada: usam coordenadas reais da tela.
    this.numbersLayer = el('div', 'camada-numeros');
    document.body.appendChild(this.numbersLayer);
    this.fitToScreen();
    window.addEventListener('resize', () => this.fitToScreen());
    window.addEventListener('orientationchange', () => setTimeout(() => this.fitToScreen(), 200));
    this.deathShown = false;
    this.targetT = 0;
    this.textT = 0;
  }

  /** A HUD é desenhada em 1280×600 virtuais e escalada por igual para caber em qualquer tela. */
  fitToScreen() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const s = Math.min(w / 1280, h / 600);
    this.root.style.width = `${w / s}px`;
    this.root.style.height = `${h / s}px`;
    this.root.style.transform = `scale(${s})`;
  }

  attach(game) {
    this.game = game;
    this.menu = new Menu(this.root, game);
    this.build();
  }

  build() {
    const r = this.root;
    const g = this.game;

    // Canto superior esquerdo: retrato, vida, Qi, fôlego e reino.
    const status = el('div', 'hud-status', `
      <div class="retrato"><div class="retrato-rosto"></div></div>
      <div class="barras">
        <div class="barra barra-vida"><div class="preenche"></div><span></span></div>
        <div class="barra barra-qi"><div class="preenche"></div><span></span></div>
        <div class="folego">${'<i></i>'.repeat(5)}</div>
        <div class="texto-reino"></div>
        <div class="estados"></div>
      </div>
      <button class="selo-reino" aria-label="Cultivo"><img src="${icon('cultivo_dantian')}" alt=""></button>`);
    r.appendChild(status);
    status.querySelector('.selo-reino').onclick = () => this.openMenu('cultivo');
    this.hp = status.querySelector('.barra-vida');
    this.qi = status.querySelector('.barra-qi');
    this.folego = [...status.querySelectorAll('.folego i')];
    this.estados = status.querySelector('.estados');
    this.realmText = status.querySelector('.texto-reino');

    // Ornamento central com o nome da área.
    this.area = el('div', 'hud-area', '<span class="losango"></span><b>Pátio da Seita</b><i class="hora"></i><span class="losango"></span>');
    r.appendChild(this.area);

    // Alvo travado/atingido e barra de chefe.
    this.target = el('div', 'hud-alvo', '<b></b><div class="barra barra-alvo"><div class="preenche"></div></div>');
    r.appendChild(this.target);

    // Superior direito: atalhos de painéis + minimapa.
    const topo = el('div', 'hud-topo-direita');
    for (const [id, painel, label] of [
      ['ui_inventario', 'bolsa', 'Bolsa'], ['armadura_peitoral', 'equipamento', 'Equipamento'],
      ['ui_seita', 'cultivo', 'Cultivo'], ['ui_missao', 'missoes', 'Missões'],
    ]) {
      const b = el('button', 'btn-hex', `<img src="${icon(id)}" alt=""><i class="alerta"></i>`);
      b.setAttribute('aria-label', label);
      b.dataset.painel = painel;
      b.onclick = () => this.openMenu(painel);
      topo.appendChild(b);
    }
    this.questAlert = topo.querySelector('[data-painel="missoes"] .alerta');
    r.appendChild(topo);

    const mini = el('div', 'minimapa', '<canvas width="220" height="220"></canvas><button class="mini-zoom" aria-label="Zoom">+</button><button class="mini-mapa" aria-label="Mapa"><img src="icons/ui_mapa.png" alt=""></button>');
    r.appendChild(mini);
    this.miniCanvas = mini.querySelector('canvas');
    this.miniZoom = 1;
    mini.querySelector('.mini-zoom').onclick = () => {
      this.miniZoom = this.miniZoom === 1 ? 2 : 1;
      mini.querySelector('.mini-zoom').textContent = this.miniZoom === 1 ? '+' : '−';
    };
    mini.querySelector('.mini-mapa').onclick = () => this.openMenu('mapa');

    // Coluna direita sob o minimapa.
    const dir = el('div', 'hud-coluna-direita');
    for (const [id, acao, label] of [
      ['item_manual_marcial', () => this.openMenu('tecnicas'), 'Técnicas'],
      ['elemento_espaco', () => this.openMenu('elementos'), 'Elementos'],
      ['cultivo_meditacao', () => { g.input.press('meditar'); g.input.release('meditar'); }, 'Meditar'],
    ]) {
      const b = el('button', 'btn-quadrado', `<img src="${icon(id)}" alt="">`);
      b.setAttribute('aria-label', label);
      b.onclick = acao;
      dir.appendChild(b);
    }
    this.meditateBtn = dir.lastChild;
    r.appendChild(dir);

    // Coluna esquerda retrátil.
    const esq = el('div', 'hud-coluna-esquerda');
    const lista = el('div', 'lista');
    for (const [id, painel, label] of [
      ['ui_missao', 'missoes', 'Missões'], ['ui_mapa', 'mapa', 'Mapa'], ['cultivo_meridianos', 'meridianos', 'Meridianos'], ['ui_configuracoes', 'config', 'Configurações'],
    ]) {
      const b = el('button', 'btn-lista', `<img src="${icon(id)}" alt="">`);
      b.setAttribute('aria-label', label);
      b.onclick = () => this.openMenu(painel);
      lista.appendChild(b);
    }
    const seta = el('button', 'seta', '‹');
    seta.setAttribute('aria-label', 'Recolher');
    seta.onclick = () => {
      esq.classList.toggle('recolhida');
      seta.textContent = esq.classList.contains('recolhida') ? '›' : '‹';
    };
    esq.append(lista, seta);
    r.appendChild(esq);

    // Inferior central: barra de cultivo + técnicas + pílulas.
    const base = el('div', 'hud-base');
    base.innerHTML = `
      <div class="barra-cultivo"><img src="${icon('cultivo_dantian')}" alt=""><div class="trilho"><div class="preenche"></div></div><span></span></div>
      <div class="linha-tecnicas"></div>`;
    const linha = base.querySelector('.linha-tecnicas');
    this.cultBar = base.querySelector('.barra-cultivo');
    this.potion1 = this.potionButton('consumivel_pilula_cura', 'pocao1');
    linha.appendChild(this.potion1);
    this.skillButtons = [];
    for (let i = 0; i < 6; i++) {
      const b = el('button', 'slot-tecnica', '<img alt=""><div class="recarga"></div><span class="custo"></span><span class="tecla"></span>');
      b.querySelector('.tecla').textContent = i + 1;
      this.bindHold(b, `tec${i + 1}`);
      linha.appendChild(b);
      this.skillButtons.push(b);
    }
    this.potion2 = this.potionButton('consumivel_pilula_qi', 'pocao2');
    linha.appendChild(this.potion2);
    r.appendChild(base);

    this.buildJoystick();

    // Grupo de ações (direita inferior).
    const acoes = el('div', 'hud-acoes');
    const mk = (cls, id, action, label, inner = null) => {
      const b = el('button', `btn-acao ${cls}`, inner ?? `<img src="${icon(id)}" alt="">`);
      b.setAttribute('aria-label', label);
      this.bindHold(b, action);
      acoes.appendChild(b);
      return b;
    };
    mk('atacar', 'ui_atacar', 'atacar', 'Atacar');
    mk('defender', 'ui_defender', 'defender', 'Defender');
    mk('esquivar', 'mobilidade_passo_vazio', 'esquivar', 'Esquivar', `<img src="${icon('treino_corrida')}" alt="">`);
    mk('pular', 'ui_pular', 'pular', 'Pular');
    this.lockBtn = mk('travar', null, 'travar', 'Travar alvo', '<span class="mira"></span>');
    r.appendChild(acoes);

    const correr = el('button', 'btn-correr', `<img src="${icon('treino_corrida')}" alt="">`);
    correr.setAttribute('aria-label', 'Correr');
    this.bindHold(correr, 'correr');
    this.runBtn = correr;
    r.appendChild(correr);

    this.toastBox = el('div', 'toasts');
    r.appendChild(this.toastBox);
    this.fpsBox = el('div', 'fps');
    r.appendChild(this.fpsBox);

    this.death = el('div', 'tela-morte', '<h2>Você caiu</h2><p>Seu Qi se dispersou, mas a fundação permanece.</p><button>Renascer no pátio</button>');
    this.death.querySelector('button').onclick = () => {
      this.death.classList.remove('visivel');
      this.game.respawnPlayer();
    };
    r.appendChild(this.death);
  }

  potionButton(itemId, action) {
    const b = el('button', 'slot-pocao', `<img src="${icon(ITEMS[itemId].icone)}" alt=""><span class="qtd"></span><div class="recarga"></div>`);
    b.setAttribute('aria-label', ITEMS[itemId].nome);
    b.dataset.item = itemId;
    this.bindHold(b, action);
    return b;
  }

  /** Pressionar/soltar com toque e mouse, sem disparar o arrasto de câmera. */
  bindHold(button, action) {
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      button.classList.add('pressionado');
      this.game.input.press(action);
    };
    const up = (e) => {
      e.preventDefault();
      button.classList.remove('pressionado');
      this.game.input.release(action);
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointerleave', up);
    button.addEventListener('pointercancel', up);
  }

  buildJoystick() {
    const joy = el('div', 'joystick', '<div class="anel"><span class="seta s-cima"></span><span class="seta s-baixo"></span><span class="seta s-esq"></span><span class="seta s-dir"></span><div class="manete"><i></i></div></div>');
    this.root.appendChild(joy);
    const ring = joy.querySelector('.anel');
    const knob = joy.querySelector('.manete');
    let active = null;
    const move = (e) => {
      const rect = ring.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const max = rect.width * 0.36;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > max) {
        dx = (dx / d) * max;
        dy = (dy / d) * max;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / max;
      const ny = -dy / max;
      const mag = Math.hypot(nx, ny);
      const dead = 0.12;
      const k = mag < dead ? 0 : (mag - dead) / (1 - dead) / mag;
      this.game.input.move.x = nx * k;
      this.game.input.move.y = ny * k;
    };
    joy.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      active = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      move(e);
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === active) move(e); });
    const end = (e) => {
      if (e.pointerId !== active) return;
      active = null;
      knob.style.transform = '';
      this.game.input.move.x = 0;
      this.game.input.move.y = 0;
    };
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
  }

  areaName(p) {
    const g = this.game;
    if (g.arena.waterAt(p.x, p.z)) return 'Lago Espelhado';
    if (p.x < -24 && p.z < -29) return p.y > 6 ? 'Topo do Penhasco' : 'Penhasco do Eremita';
    if (Math.hypot(p.x - g.arena.bossSpot[0], p.z - g.arena.bossSpot[1]) < 9) return 'Círculo da Lâmina Rubra';
    if (Math.hypot(p.x, p.z - 30) < 12) return 'Pagode da Seita';
    if (p.x < -18 && p.z > 0) return 'Vila';
    if (p.x > 10 && p.z < -5) return 'Estrada dos Bandidos';
    return 'Pátio da Seita';
  }

  openMenu(tab) {
    this.menu.open(tab);
  }

  refreshMenu() {
    this.menu.refresh();
  }

  setTarget(t) {
    this.targetEntity = t;
    this.targetT = 4;
  }

  showDeath() {
    this.deathShown = true;
    this.death.classList.add('visivel');
  }

  toast(msg) {
    const t = el('div', 'toast');
    t.textContent = msg;
    this.toastBox.appendChild(t);
    while (this.toastBox.children.length > 3) this.toastBox.firstChild.remove();
    setTimeout(() => t.classList.add('saindo'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  update(dt) {
    const g = this.game;
    const p = g.player;
    const c = g.state.cultivo;
    const setBar = (bar, v, max) => {
      bar.querySelector('.preenche').style.transform = `scaleX(${Math.max(0, v / max)})`;
    };
    setBar(this.hp, p.hp, p.hpMax);
    setBar(this.qi, p.qi, p.stats.qiMax);
    const segs = this.folego.length;
    const f = (p.folego / p.stats.folegoMax) * segs;
    this.folego.forEach((s, i) => { s.style.opacity = f >= i + 1 ? 1 : f > i ? 0.25 + (f - i) * 0.6 : 0.15; });

    this.textT -= dt;
    if (this.textT <= 0) {
      this.textT = 0.2;
      this.hp.querySelector('span').textContent = `${Math.ceil(p.hp)} / ${p.hpMax}`;
      this.qi.querySelector('span').textContent = `${Math.floor(p.qi)} / ${p.stats.qiMax}`;
      this.realmText.textContent = `${REALMS[c.reino].nome} · ${c.estagio}º`;
      const need = progressNeeded(c.reino, c.estagio);
      this.cultBar.querySelector('span').textContent = c.perfeicao ? 'Perfeição — Ruptura disponível' : `${Math.floor((c.progresso / need) * 100)}%`;
      this.cultBar.classList.toggle('perfeicao', c.perfeicao);
      this.estados.innerHTML = [...p.statuses.keys()].map((s) => `<img src="${icon(skills.estados[s].icone)}" alt="${s}">`).join('');
      const pend = Object.values(g.state.missoes).some((m) => m.concluida && !m.entregue);
      this.questAlert.style.display = pend ? 'block' : 'none';
      for (const b of [this.potion1, this.potion2]) b.querySelector('.qtd').textContent = g.countItem(b.dataset.item);
      const f = g.dayTime ?? 0.5;
      const periodo = f < 0.22 || f >= 0.8 ? '☾ Noite' : f < 0.3 ? '☀ Amanhecer' : f < 0.7 ? '☀ Dia' : '☀ Entardecer';
      this.area.querySelector('.hora').textContent = periodo;
      this.area.querySelector('b').textContent = this.areaName(g.player.pos);
      this.fpsBox.style.display = g.state.config.mostrarFps ? 'block' : 'none';
      this.fpsBox.textContent = `${g.fps} FPS`;
      this.meditateBtn.classList.toggle('ativo', p.state === 'meditando');
      this.runBtn.classList.toggle('ativo', p.sprinting);
      this.lockBtn.classList.toggle('ativo', !!g.lockEntity);
    }
    const need = progressNeeded(c.reino, c.estagio);
    this.cultBar.querySelector('.preenche').style.transform = `scaleX(${c.progresso / need})`;

    g.state.barra.forEach((id, i) => {
      const s = skills.tecnicas[id];
      const b = this.skillButtons[i];
      if (b.dataset.skill !== id) {
        b.dataset.skill = id;
        b.querySelector('img').src = icon(s.icone);
        b.querySelector('.custo').textContent = s.custoQi;
        b.setAttribute('aria-label', s.nome);
      }
      const cd = p.cooldowns[id] ?? 0;
      b.querySelector('.recarga').style.background = cd > 0 ? `conic-gradient(rgba(0,0,0,.72) ${(cd / s.recarga) * 360}deg, transparent 0)` : 'none';
      b.classList.toggle('sem-qi', p.qi < s.custoQi);
    });
    for (const b of [this.potion1, this.potion2]) {
      const id = b.dataset.item;
      const cd = p.itemCooldowns[id] ?? 0;
      b.querySelector('.recarga').style.background = cd > 0 ? `conic-gradient(rgba(0,0,0,.72) ${(cd / ITEMS[id].recarga) * 360}deg, transparent 0)` : 'none';
    }

    // Quadro do alvo: travado > atingido recentemente > chefe em combate.
    this.targetT -= dt;
    let t = g.lockEntity ?? (this.targetT > 0 ? this.targetEntity : null);
    if (!t && g.boss.alive && g.boss.state !== 'livre' && g.distanceTo(g.boss) < 20) t = g.boss;
    if (t && t.alive !== false && t.hpMax < 9000) {
      this.target.style.display = 'flex';
      this.target.classList.toggle('chefe', !!t.def?.chefe);
      this.target.querySelector('b').textContent = t.name;
      setBar(this.target, t.hp, t.hpMax);
    } else if (t && t.hpMax >= 9000) {
      this.target.style.display = 'flex';
      this.target.classList.remove('chefe');
      this.target.querySelector('b').textContent = t.name;
      setBar(this.target, 1, 1);
    } else this.target.style.display = 'none';

    this.drawMinimap();
  }

  drawMinimap() {
    const g = this.game;
    const ctx = this.miniCanvas.getContext('2d');
    const W = this.miniCanvas.width;
    const scale = (W / 50) * this.miniZoom; // 50 m visíveis
    const p = g.player.pos;
    ctx.save();
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = '#3f6a33';
    ctx.fillRect(0, 0, W, W);
    ctx.translate(W / 2, W / 2);
    const tx = (x) => (x - p.x) * scale;
    const tz = (z) => (z - p.z) * scale;
    ctx.fillStyle = '#8a8a86';
    ctx.fillRect(tx(-12), tz(-7), 24 * scale, 22 * scale);
    for (const o of g.arena.obstacles) {
      ctx.save();
      ctx.translate(tx(o.x), tz(o.z));
      ctx.rotate(-o.rotY);
      ctx.fillStyle = o.cor;
      if (o.arvore) {
        ctx.beginPath();
        ctx.arc(0, 0, (o.w / 2) * scale, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect((-o.w / 2) * scale, (-o.d / 2) * scale, o.w * scale, o.d * scale);
      ctx.restore();
    }
    for (const d of g.dummies) {
      ctx.fillStyle = '#d4a23a';
      ctx.fillRect(tx(d.pos.x) - 2, tz(d.pos.z) - 2, 4, 4);
    }
    for (const e of g.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = e.def.chefe ? '#ff3030' : '#e05050';
      ctx.beginPath();
      ctx.arc(tx(e.pos.x), tz(e.pos.z), e.def.chefe ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Jogador: seta dourada apontando para onde olha.
    ctx.rotate(-g.player.yaw + Math.PI);
    ctx.fillStyle = '#ffd24a';
    ctx.strokeStyle = '#1a1222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
