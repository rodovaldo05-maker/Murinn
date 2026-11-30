// Painéis do menu (referência: bolsa com abas, equipamento com silhueta, círculo de cultivo,
// meridianos, elementos e mapa em pergaminho). Cada painel lê e altera o estado real do jogo.
import skills from '../data/skills.json';
import { ITEMS, SLOTS } from '../inventory/Inventory.js';
import { progressNeeded, realmName, REALMS, STAGES } from '../cultivation/Cultivation.js';
import { QUESTS } from '../game/Quests.js';
import { CLASSES_ARMA, ESTILOS, ESTILOS_PUNHO, compativel, conjuntoAtual, equiparTecnica, estiloDoConjunto, removerTecnica } from '../game/Loadout.js';

const NOME_GOLPE = {
  jab: 'jab', direto: 'direto', cotovelada: 'cotovelada', gancho: 'gancho', ombrada: 'ombrada', chute_baixo: 'chute baixo', chute_frontal: 'chute frontal',
  chute_alto: 'chute alto', rasteira: 'rasteira', chute_giratorio: 'chute giratório', empurrao: 'empurrão', joelhada: 'joelhada', cotovelada_desc: 'cotovelada descendente',
  pisao: 'pisão', projecao: 'agarrão e projeção', horizontal: 'corte horizontal', reverso: 'revés', ascendente: 'corte ascendente', descendente: 'corte descendente',
  estocada: 'estocada', sb_diagonal: 'diagonal pesado', sb_baixo: 'revés baixo', sb_giro: 'giro', sb_esmagar: 'golpe esmagador', ln_estocada: 'estocada',
  ln_alta: 'estocada alta', ln_varredura: 'varredura baixa', ln_giro: 'giro da haste', ln_investida: 'investida', selo_d: 'disparo de Ki', selo_e: 'disparo de Ki', selo_duplo: 'disparo duplo',
};
import { ESTACOES, RECEITAS, podeFabricar } from '../inventory/Crafting.js';
import { countItem } from '../inventory/Inventory.js';
import recipesData from '../data/recipes.json';

import { buildTrainingPanel } from './TrainingPanel.js';

const icon = (id) => `icons/${id}.png`;

const TABS = [
  ['bolsa', 'ui_inventario', 'Bolsa'],
  ['equipamento', 'armadura_peitoral', 'Equipamento'],
  ['cultivo', 'cultivo_meditacao', 'Cultivo'],
  ['treinos', 'treino_flexao', 'Treinos'],
  ['meridianos', 'cultivo_meridianos', 'Meridianos'],
  ['elementos', 'elemento_espaco', 'Elementos'],
  ['tecnicas', 'item_manual_marcial', 'Técnicas'],
  ['missoes', 'ui_missao', 'Missões'],
  ['mapa', 'ui_mapa', 'Mapa'],
  ['config', 'ui_configuracoes', 'Configurações'],
];

const CATEGORIAS = [
  ['tudo', 'ui_inventario', 'Tudo', () => true],
  ['armas', 'arma_espada_reta', 'Armas', (i) => i.tipo === 'arma'],
  ['armaduras', 'roupa_tunica', 'Armaduras', (i) => ['armadura', 'roupa', 'artefato'].includes(i.tipo)],
  ['consumiveis', 'consumivel_pilula_cura', 'Consumíveis', (i) => i.tipo === 'consumivel'],
  ['materiais', 'recurso_ervas', 'Materiais', (i) => ['material', 'moeda', 'pergaminho'].includes(i.tipo)],
];

const SLOT_INFO = {
  arma: ['Arma', 'arma_espada_reta'], cabeca: ['Cabeça', 'armadura_elmo'], peito: ['Peito', 'roupa_tunica'],
  maos: ['Mãos', 'armadura_luvas'], pes: ['Pés', 'roupa_sandalia'], anel: ['Anel', 'artefato_anel'],
};

const ELEMENTOS = [
  ['fogo', 'elemento_fogo', 'Fogo'], ['agua', 'elemento_agua', 'Água'], ['terra', 'elemento_terra', 'Terra'],
  ['vento', 'elemento_vento', 'Vento'], ['gelo', 'elemento_gelo', 'Gelo'], ['raio', 'elemento_raio', 'Raio'],
  ['luz', 'elemento_luz', 'Luz'], ['trevas', 'elemento_trevas', 'Trevas'], ['espaco', 'elemento_espaco', 'Espaço'],
];

const MERIDIANOS = [
  [50, 14], [50, 26], [50, 38], [50, 50], [36, 30], [64, 30], [27, 46], [73, 46], [42, 66], [58, 66], [41, 84], [59, 84],
];

function describe(item) {
  const partes = [];
  const nomes = { ataque: 'Ataque', defesa: 'Defesa', qiMax: 'Qi máx.', agilidade: 'Agilidade', alcance: 'Alcance' };
  for (const [k, v] of Object.entries(item.bonus ?? {})) partes.push(`${nomes[k] ?? k} ${v > 0 ? '+' : ''}${v}`);
  const e = item.efeito ?? {};
  if (e.vida) partes.push(`Restaura ${e.vida} de vida`);
  if (e.qi) partes.push(`Restaura ${e.qi} de Qi`);
  if (e.folego) partes.push('Restaura o fôlego');
  if (e.limparEstados) partes.push('Remove estados alterados');
  if (e.estabilidade) partes.push(`Estabilidade de ruptura +${e.estabilidade}`);
  if (item.tipo === 'material') partes.push('Material de fabricação: use no Caldeirão de Alquimia ou na Forja, ou venda ao mercador');
  if (item.tipo === 'moeda') partes.push('Moeda de troca entre cultivadores');
  if (item.tipo === 'pergaminho') partes.push('Registro da técnica Corte de Qi, já aprendida');
  if (item.descricao) partes.push(item.descricao);
  if (e.regeneracao) partes.push(`Regenera ${e.regeneracao[0]} de vida/s por ${e.regeneracao[1]} s`);
  if (e.escudo) partes.push(`Escudo: -${Math.round(e.escudo[1] * 100)}% de dano por ${e.escudo[0]} s`);
  if (e.arremesso) partes.push(`Arremesso: ${e.arremesso.dano} de dano e queimadura`);
  return partes.join(' · ');
}

export class Menu {
  constructor(root, game) {
    this.game = game;
    this.tab = 'bolsa';
    this.categoria = 'tudo';
    this.selected = null;
    this.skillSlot = 0;
    this.el = document.createElement('div');
    this.el.className = 'menu';
    this.el.innerHTML = `
      <div class="menu-janela">
        <nav class="menu-abas"></nav>
        <section class="menu-conteudo"></section>
        <button class="menu-fechar" aria-label="Fechar">✕</button>
      </div>`;
    root.appendChild(this.el);
    this.nav = this.el.querySelector('.menu-abas');
    this.body = this.el.querySelector('.menu-conteudo');
    for (const [id, ic, label] of TABS) {
      const b = document.createElement('button');
      b.dataset.tab = id;
      b.innerHTML = `<img src="${icon(ic)}" alt=""><span>${label}</span>`;
      b.onclick = () => this.open(id);
      this.nav.appendChild(b);
    }
    this.el.querySelector('.menu-fechar').onclick = () => this.close();
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) this.close(); });
    window.addEventListener('keydown', (e) => {
      if (this.isOpen && (e.code === 'Escape' || e.code === 'KeyI')) {
        e.stopImmediatePropagation();
        this.close();
      }
    }, true);
  }

  get isOpen() {
    return this.el.classList.contains('aberto');
  }

  open(tab, ctx = null) {
    this.tab = tab;
    this.ctx = ctx;
    this.selected = null;
    this.el.classList.add('aberto');
    this.game.menuOpen = true;
    this.game.audio.play('ui');
    this.refresh();
  }

  close() {
    this.el.classList.remove('aberto');
    this.game.menuOpen = false;
    this.game.last = performance.now();
    this.game.persist();
  }

  refresh() {
    if (!this.isOpen) return;
    for (const b of this.nav.children) b.classList.toggle('ativa', b.dataset.tab === this.tab);
    this.body.innerHTML = '';
    this.body.className = `menu-conteudo painel-${this.tab}`;
    this[`render_${this.tab}`]();
  }

  h(html) {
    const t = document.createElement('div');
    t.innerHTML = html;
    return t.firstElementChild;
  }

  // ---------------------------------------------------------------- Bolsa
  render_bolsa() {
    const g = this.game;
    const inv = g.state.inventario;
    const wrap = this.h('<div class="bolsa"><div class="cat-abas"></div><div class="grade"></div><div class="detalhe"></div></div>');
    const abas = wrap.querySelector('.cat-abas');
    for (const [id, ic, label] of CATEGORIAS) {
      const b = this.h(`<button class="${this.categoria === id ? 'ativa' : ''}" aria-label="${label}"><img src="${icon(ic)}" alt=""></button>`);
      b.onclick = () => { this.categoria = id; this.selected = null; this.refresh(); };
      abas.appendChild(b);
    }
    const filtro = CATEGORIAS.find((c) => c[0] === this.categoria)[3];
    const grade = wrap.querySelector('.grade');
    const pilhas = inv.pilhas.filter((p) => filtro(ITEMS[p.id]));
    const total = Math.max(15, Math.ceil(pilhas.length / 5) * 5);
    for (let i = 0; i < total; i++) {
      const p = pilhas[i];
      const cell = this.h(`<button class="celula ${p && this.selected === p.id ? 'selecionada' : ''}">${p ? `<img src="${icon(ITEMS[p.id].icone)}" alt=""><span>${p.qtd > 1 ? p.qtd : ''}</span>` : ''}</button>`);
      if (p) cell.onclick = () => { this.selected = p.id; this.refresh(); };
      grade.appendChild(cell);
    }
    const det = wrap.querySelector('.detalhe');
    if (this.selected && g.countItem(this.selected) > 0) {
      const item = ITEMS[this.selected];
      det.innerHTML = `<img src="${icon(item.icone)}" alt=""><div><b>${item.nome}</b><small>${describe(item)}</small></div>`;
      if (item.tipo === 'consumivel') {
        const b = this.h('<button class="btn-ouro">Usar</button>');
        b.onclick = () => { g.useItem(this.selected); this.refresh(); };
        det.appendChild(b);
      }
      if (item.tipo === 'consumivel' || item.tipo === 'treino') {
        const naBarra = g.state.barra.includes(this.selected);
        const b = this.h(`<button class="btn-ouro">${naBarra ? 'Tirar da barra' : 'Fixar na barra'}</button>`);
        b.onclick = () => { g.toggleHotbarItem(this.selected); g.ui.hotbarDirty = true; this.refresh(); };
        det.appendChild(b);
      } else if (item.slot) {
        const b = this.h('<button class="btn-ouro">Equipar</button>');
        b.onclick = () => { g.equipItem(this.selected); this.selected = null; this.refresh(); };
        det.appendChild(b);
      }
    } else {
      det.innerHTML = `<small>${inv.pilhas.length} / 30 espaços ocupados. Toque em um item para ver detalhes.</small>`;
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Equipamento
  render_equipamento() {
    const g = this.game;
    const inv = g.state.inventario;
    const st = g.player.stats;
    const wrap = this.h(`<div class="equipamento">
      <div class="slots esq"></div>
      <div class="silhueta"><div class="s-cabeca"></div><div class="s-tronco"></div><div class="s-braco e"></div><div class="s-braco d"></div><div class="s-perna e"></div><div class="s-perna d"></div></div>
      <div class="slots dir"></div>
      <div class="atributos">
        <div><span>Ataque</span><b>${st.ataque}</b></div><div><span>Defesa</span><b>${st.defesa}</b></div>
        <div><span>Vida máx.</span><b>${st.vidaMax}</b></div><div><span>Qi máx.</span><b>${st.qiMax}</b></div>
        <div><span>Agilidade</span><b>${st.agilidade}</b></div><div><span>Alcance extra</span><b>${st.alcance.toFixed(1)} m</b></div>
      </div></div>`);
    SLOTS.forEach((slot, i) => {
      const id = inv.equipado[slot];
      const [label, placeholder] = SLOT_INFO[slot];
      const b = this.h(`<button class="slot ${id ? '' : 'vazio'}" title="${label}"><img src="${icon(id ? ITEMS[id].icone : placeholder)}" alt=""><small>${id ? ITEMS[id].nome : label}</small></button>`);
      b.onclick = () => {
        if (id) g.unequipSlot(slot);
        else { this.tab = 'bolsa'; this.categoria = slot === 'arma' ? 'armas' : 'armaduras'; }
        this.refresh();
      };
      wrap.querySelector(i < 3 ? '.slots.esq' : '.slots.dir').appendChild(b);
    });
    this.body.appendChild(wrap);
    this.body.appendChild(this.h('<p class="dica">Toque num slot ocupado para desequipar; num vazio para escolher na bolsa.</p>'));
  }

  // ---------------------------------------------------------------- Cultivo
  render_cultivo() {
    const g = this.game;
    const c = g.state.cultivo;
    const need = progressNeeded(c.reino, c.estagio);
    const info = g.breakthroughInfo();
    const wrap = this.h('<div class="cultivo"><div class="circulo"><img class="centro" alt=""></div><div class="info"></div></div>');
    wrap.querySelector('.centro').src = icon('cultivo_meditacao');
    const circ = wrap.querySelector('.circulo');
    for (let i = 0; i < STAGES; i++) {
      const a = (i / STAGES) * Math.PI * 2 - Math.PI / 2;
      const s = this.h(`<span class="estrela ${i < c.estagio - 1 || (i === c.estagio - 1 && c.perfeicao) ? 'acesa' : i === c.estagio - 1 ? 'atual' : ''}">★</span>`);
      s.style.left = `${50 + Math.cos(a) * 42}%`;
      s.style.top = `${50 + Math.sin(a) * 42}%`;
      circ.appendChild(s);
    }
    const proximo = REALMS[c.reino + 1]?.nome ?? '—';
    const infoEl = wrap.querySelector('.info');
    infoEl.innerHTML = `
      <h3>${realmName(c)}</h3>
      <small>Etapa ${REALMS[c.reino].etapa} · reino ${c.reino + 1} de ${REALMS.length}</small>
      <div class="linha"><span>Progresso</span><div class="trilho"><div class="preenche" style="transform:scaleX(${c.progresso / need})"></div></div><b>${Math.floor(c.progresso)} / ${need}</b></div>
      <div class="linha"><span>Estabilidade</span><div class="trilho"><div class="preenche azul" style="transform:scaleX(${c.estabilidade / 100})"></div></div><b>${Math.round(c.estabilidade)}</b></div>
      <div class="linha"><span>Fadiga</span><div class="trilho"><div class="preenche vermelho" style="transform:scaleX(${c.fadiga / 100})"></div></div><b>${Math.round(c.fadiga)}</b></div>
      <p>O progresso vem de meditação, treino no boneco e combate. Repetir a mesma ação rende cada vez menos; descanse e varie.</p>
      <p>Ruptura para <b>${proximo}</b>: chance de ${Math.round(info.chance * 100)}%. Se falhar: perde 30% do estágio, sofre dano e ganha +10 de estabilidade.</p>`;
    const acoes = this.h('<div class="acoes"></div>');
    const med = this.h(`<button class="btn-ouro">${g.player.state === 'meditando' ? 'Parar de meditar' : 'Meditar'}</button>`);
    med.onclick = () => { this.close(); g.player.toggleMeditation(); };
    const rup = this.h(`<button class="btn-ouro destaque" ${c.perfeicao ? '' : 'disabled'}>Tentar Ruptura</button>`);
    rup.onclick = () => { this.close(); g.tryBreakthrough(); };
    acoes.append(med, rup);
    infoEl.appendChild(acoes);
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Treinos
  render_treinos() {
    this.body.appendChild(buildTrainingPanel(this.game, {
      aba: this.ctx?.caminho ?? 'fisico',
      onStart: (id) => {
        this.close();
        this.game.player.training.start(id);
      },
    }));
  }

  // ---------------------------------------------------------------- Meridianos
  render_meridianos() {
    const c = this.game.state.cultivo;
    // Meridianos abertos crescem com o progresso total do cultivo (12 canais principais).
    const total = c.reino * STAGES + (c.estagio - 1);
    const abertos = Math.min(MERIDIANOS.length, 2 + Math.floor(total / 2));
    const wrap = this.h('<div class="meridianos"><div class="corpo"><img src="icons/cultivo_meridianos.png" alt=""></div><div class="info"></div></div>');
    const corpo = wrap.querySelector('.corpo');
    MERIDIANOS.forEach(([x, y], i) => {
      const n = this.h(`<span class="no ${i < abertos ? 'aberto' : ''}"></span>`);
      n.style.left = `${x}%`;
      n.style.top = `${y}%`;
      corpo.appendChild(n);
    });
    wrap.querySelector('.info').innerHTML = `<h3>Meridianos</h3><p><b>${abertos}</b> de ${MERIDIANOS.length} canais principais abertos.</p>
      <p>Cada dois estágios abrem um novo canal. Canais abertos sustentam o Qi máximo e a regeneração.</p>
      <p class="dica">Grafo completo de capacidade, resistência e bloqueios: fase 04 do Projeto Mestre.</p>`;
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Elementos
  render_elementos() {
    const af = this.game.state.afinidades;
    const wrap = this.h('<div class="elementos"><div class="medalhas"></div><p class="dica">A afinidade cresce ao acertar inimigos com técnicas do elemento (máx. 100).</p></div>');
    for (const [id, ic, nome] of ELEMENTOS) {
      const v = af[id] ?? 0;
      wrap.querySelector('.medalhas').appendChild(this.h(`<div class="medalha ${v > 0 ? 'ativa' : ''}"><img src="${icon(ic)}" alt=""><b>${nome}</b><div class="trilho"><div class="preenche" style="transform:scaleX(${v / 100})"></div></div><small>${v.toFixed(1)}</small></div>`));
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Técnicas
  render_tecnicas() {
    const g = this.game;
    // Abre no conjunto da postura atual.
    this.conjunto ??= conjuntoAtual({ ...g.state, postura: g.player.postura }) ?? `punho_${g.state.estiloPunho}`;
    this.skillSlot ??= 0;
    const conjunto = this.conjunto;
    const conj = g.state.conjuntos[conjunto];
    const estilo = estiloDoConjunto(conjunto);
    const escola = conjunto.startsWith('punho_') ? 'punho' : conjunto === 'selo' ? 'selo' : 'arma';
    const abas = [
      ['punho', `punho_${g.state.estiloPunho}`, 'tecnica_soco', 'Punhos'],
      ...CLASSES_ARMA.map((c) => ['arma', c, ESTILOS.armas[c].icone, ESTILOS.armas[c].nome]),
      ['selo', 'selo', 'ui_selo', 'Selo de Mão'],
    ];
    const wrap = this.h(`<div class="tecnicas">
      <div class="cat-abas"></div>
      <div class="estilo-info"><img src="${icon(estilo.icone)}" alt=""><div><b>${estilo.nome}</b><small>${estilo.descricao}</small><small class="combo">Combo: ${estilo.combo.map((c) => NOME_GOLPE[c.golpe] ?? c.golpe).join(' → ')}</small></div></div>
      <div class="estilos-punho"></div>
      <div class="barra-slots"></div><div class="lista"></div>
      <p class="dica">${escola === 'punho' ? 'Punhos: só golpes físicos. O estilo escolhido muda o combo do ataque e as técnicas.' : escola === 'selo' ? 'Selo de Mão (barra de itens): disparos de Ki, Passo do Vazio e técnicas místicas e elementais.' : 'Cada arma tem o seu estilo: equipe espada, sabre ou lança na aba Equipamento.'} Técnicas de defesa e de esquiva substituem os botões Defender e Esquivar.</p></div>`);
    const nav = wrap.querySelector('.cat-abas');
    for (const [, c, ic, nome] of abas) {
      const btn = this.h(`<button aria-label="${nome}" title="${nome}"><img src="${icon(ic)}" alt=""></button>`);
      btn.classList.toggle('ativa', c === conjunto || (c.startsWith('punho_') && escola === 'punho'));
      btn.onclick = () => { this.conjunto = c; this.skillSlot = 0; this.refresh(); };
      nav.appendChild(btn);
    }
    if (escola === 'punho') {
      const box = wrap.querySelector('.estilos-punho');
      for (const id of ESTILOS_PUNHO) {
        const e = ESTILOS.punhos[id];
        const ativo = g.state.estiloPunho === id;
        const b = this.h(`<button class="${ativo ? 'ativa' : ''} ${conjunto === `punho_${id}` ? 'vendo' : ''}"><img src="${icon(e.icone)}" alt=""><span>${e.nome}</span><em>${ativo ? 'em uso' : 'usar'}</em></button>`);
        b.onclick = () => {
          g.state.estiloPunho = id;
          this.conjunto = `punho_${id}`;
          this.skillSlot = 0;
          g.toast(`Estilo de luta: ${e.nome}`);
          g.persist();
          this.refresh();
        };
        box.appendChild(b);
      }
    }
    const slots = wrap.querySelector('.barra-slots');
    const slotBtn = (label, id, key) => {
      const t = id ? skills.tecnicas[id] : null;
      const b = this.h(`<button class="slot ${this.skillSlot === key ? 'selecionada' : ''}"><img src="${icon(t ? t.icone : key === 'defesa' ? 'ui_defender' : key === 'esquiva' ? 'treino_corrida' : 'ui_inventario')}" alt="" style="${t ? '' : 'opacity:.3'}"><span>${label}</span></button>`);
      b.title = t ? `${t.nome} (toque de novo para retirar)` : 'Vazio';
      b.onclick = () => {
        if (this.skillSlot === key && id) removerTecnica(g.state, conjunto, key);
        this.skillSlot = key;
        this.refresh();
      };
      slots.appendChild(b);
    };
    for (let i = 0; i < 4; i++) slotBtn(String(i + 1), conj.slots[i], i);
    slotBtn('Def', conj.defesa, 'defesa');
    slotBtn('Esq', conj.esquiva, 'esquiva');
    const lista = wrap.querySelector('.lista');
    const categorias = { ataque: 'Ataque', defesa: 'Defesa (substitui Defender)', esquiva: 'Esquiva (substitui Esquivar)', mobilidade: 'Mobilidade', suporte: 'Suporte' };
    const ELEM = { fisico: 'físico', neutro: 'Qi', fogo: 'fogo', gelo: 'gelo', raio: 'raio', vento: 'vento', terra: 'terra', trevas: 'trevas', luz: 'luz', espaco: 'espaço' };
    for (const [id, t] of Object.entries(skills.tecnicas)) {
      if (!compativel(id, conjunto)) continue;
      const extra = t.dano ? `Dano ${t.dano}${t.golpes ? ` ×${t.golpes}` : ''}` : t.danoPorPulso ? `${t.danoPorPulso}/pulso` : t.cura ? `Cura ${t.cura}` : t.tipo === 'voo' ? 'saltos pelo vazio' : t.tipo === 'escudo' ? `-${Math.round(t.reducao * 100)}% dano por ${t.duracao}s` : '';
      const onde = conj.slots.indexOf(id) >= 0 ? `Slot ${conj.slots.indexOf(id) + 1}` : conj.defesa === id ? 'Defender' : conj.esquiva === id ? 'Esquivar' : '';
      const row = this.h(`<button class="tecnica"><img src="${icon(t.icone)}" alt=""><div><b>${t.nome}</b><small>${categorias[t.categoria] ?? ''} · ${ELEM[t.elemento] ?? t.elemento} · Qi ${t.custoQi} · recarga ${t.recarga}s${extra ? ` · ${extra}` : ''}</small></div><span>${onde}</span></button>`);
      row.onclick = () => {
        const slot = typeof this.skillSlot === 'number' ? this.skillSlot : 0;
        const r = equiparTecnica(g.state, conjunto, id, slot);
        if (!r.ok) g.toast('Técnica incompatível com este estilo');
        g.persist();
        this.refresh();
      };
      lista.appendChild(row);
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Oficina (alquimia / forja)
  render_oficina() {
    const g = this.game;
    const est = this.ctx?.estacao ?? 'alquimia';
    const inv = g.state.inventario;
    const wrap = this.h(`<div class="oficina"><h3><img src="${icon(ESTACOES[est].icone)}" alt="" style="width:36px;vertical-align:middle"> ${ESTACOES[est].nome}</h3>
      <p class="dica">Os materiais saem da bolsa ao começar. Se você se mover ou for atingido antes de terminar, eles voltam inteiros.</p></div>`);
    for (const [id, r] of Object.entries(RECEITAS)) {
      if (r.estacao !== est) continue;
      const [prod, qtd] = r.produto;
      const pode = podeFabricar(inv, id).ok;
      const insumos = r.insumos.map(([i, q]) => `<span class="${countItem(inv, i) < q ? 'falta' : ''}"><img src="${icon(ITEMS[i].icone)}" alt="">${countItem(inv, i)}/${q}</span>`).join('');
      const row = this.h(`<div class="receita"><img src="${icon(ITEMS[prod].icone)}" alt=""><div class="info-rc"><b>${ITEMS[prod].nome} ×${qtd}</b><small>${describe(ITEMS[prod])}</small><div class="insumos">${insumos}<span>⏱ ${r.duracao}s</span></div></div></div>`);
      const b = this.h(`<button class="btn-ouro" ${pode ? '' : 'disabled'}>Fabricar</button>`);
      b.onclick = () => { this.close(); g.player.startCraft(id); };
      row.appendChild(b);
      wrap.appendChild(row);
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Loja do mercador
  render_loja() {
    const g = this.game;
    const inv = g.state.inventario;
    const L = recipesData.loja;
    const estoque = g.loja.estoque;
    const wrap = this.h(`<div class="loja"><div class="saldo"><img src="${icon('item_pedras_espirituais')}" alt=""><b>${countItem(inv, 'item_pedras_espirituais')}</b> pedras espirituais</div>
      <div class="colunas"><div class="comprar"><h3>Comprar</h3></div><div class="vender"><h3>Vender</h3></div></div>
      <p class="dica">O mercador repõe o estoque aos poucos. Itens equipados não aparecem para venda.</p></div>`);
    const compra = wrap.querySelector('.comprar');
    for (const [id, [preco]] of Object.entries(L.estoque)) {
      const qtd = estoque[id] ?? 0;
      const row = this.h(`<div class="mercadoria"><img src="${icon(ITEMS[id].icone)}" alt=""><div><b>${ITEMS[id].nome}</b><small>${preco} pedras · estoque ${qtd}</small></div></div>`);
      const b = this.h(`<button class="btn-ouro" ${qtd > 0 ? '' : 'disabled'}>Comprar</button>`);
      b.onclick = () => { g.buy(id); this.refresh(); };
      row.appendChild(b);
      compra.appendChild(row);
    }
    const venda = wrap.querySelector('.vender');
    let algum = false;
    for (const p of inv.pilhas) {
      const preco = L.venda[p.id];
      if (!preco) continue;
      algum = true;
      const row = this.h(`<div class="mercadoria"><img src="${icon(ITEMS[p.id].icone)}" alt=""><div><b>${ITEMS[p.id].nome} ×${p.qtd}</b><small>${preco} pedras cada</small></div></div>`);
      const b = this.h('<button class="btn-ouro">Vender 1</button>');
      b.onclick = () => { g.sell(p.id); this.refresh(); };
      row.appendChild(b);
      venda.appendChild(row);
    }
    if (!algum) venda.appendChild(this.h('<p class="dica">Nada para vender. Colete ervas, minério e madeira.</p>'));
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Missões
  render_missoes() {
    const g = this.game;
    const wrap = this.h('<div class="missoes"></div>');
    for (const q of QUESTS) {
      const s = g.state.missoes[q.id];
      const unidade = { meditar: ' s', nadar: ' m', corrida: ' m', montaria: ' m' }[q.evento] ?? '';
      const meta = `${Math.floor(s.progresso)} / ${q.meta}${unidade}`;
      const rec = q.recompensa.map(([id, n]) => `<img src="${icon(ITEMS[id].icone)}" alt="" title="${ITEMS[id].nome}">×${n}`).join(' ');
      const row = this.h(`<div class="missao ${s.entregue ? 'entregue' : s.concluida ? 'pronta' : ''}"><div><b>${q.nome}</b><small>${q.desc}</small><div class="trilho"><div class="preenche" style="transform:scaleX(${s.progresso / q.meta})"></div></div></div><div class="recompensa">${rec}<span>${meta}</span></div></div>`);
      if (s.concluida && !s.entregue) {
        const b = this.h('<button class="btn-ouro">Resgatar</button>');
        b.onclick = () => { g.claimQuest(q.id); this.refresh(); };
        row.appendChild(b);
      } else if (s.entregue) row.appendChild(this.h('<span class="selo">✓</span>'));
      wrap.appendChild(row);
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Mapa
  render_mapa() {
    const g = this.game;
    const wrap = this.h('<div class="mapa"><div class="pergaminho"><canvas width="520" height="520"></canvas></div></div>');
    const ctx = wrap.querySelector('canvas').getContext('2d');
    const W = 520;
    const s = W / 92;
    const tx = (x) => W / 2 + x * s;
    ctx.fillStyle = '#d8c08a';
    ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#b9a06a';
    ctx.fillRect(tx(-12), tx(-7), 24 * s, 22 * s);
    for (const o of g.arena.obstacles) {
      ctx.save();
      ctx.translate(tx(o.x), tx(o.z));
      ctx.rotate(-o.rotY);
      ctx.fillStyle = o.arvore ? '#6f8a4a' : o.agua ? '#5a9ab8' : '#6a5038';
      ctx.fillRect((-o.w / 2) * s, (-o.d / 2) * s, o.w * s, o.d * s);
      ctx.restore();
    }
    const marks = [
      ['mundo_templo', 0, 30, 'Pagode'], ['profissao_alquimia', -9, 22, 'Alquimia'], ['profissao_forja', -29, 14, 'Forja'], ['item_pedras_espirituais', -21, 14.5, 'Mercador'], ['mundo_mina', -32, -30, 'Penhasco'], ['mundo_vila', -25, 15, 'Vila'], ['mundo_floresta', 30, -34, 'Floresta'],
      ['mundo_chefe', ...g.arena.bossSpot, 'Lâmina Rubra'], ['mundo_ruina', 18, -14, 'Bandidos'], ['ui_seita', 0, 4, 'Pátio'],
    ];
    const pending = marks.length;
    let loaded = 0;
    const drawLabels = () => {
      for (const [, x, z, nome] of marks) {
        ctx.fillStyle = '#3a2416';
        ctx.font = 'bold 13px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(nome, tx(x), tx(z) + 30);
      }
      const p = g.player.pos;
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(tx(p.x), tx(p.z), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    for (const [ic, x, z] of marks) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, tx(x) - 22, tx(z) - 22, 44, 44);
        if (++loaded === pending) drawLabels();
      };
      img.onerror = () => { if (++loaded === pending) drawLabels(); };
      img.src = icon(ic);
    }
    this.body.appendChild(wrap);
  }

  // ---------------------------------------------------------------- Configurações
  render_config() {
    const g = this.game;
    const cfg = g.state.config;
    const wrap = this.h(`<div class="config">
      <label>Biotipo do personagem <select data-k="biotipo"><option value="padrao">Padrão</option><option value="feminino">Feminino</option><option value="musculoso">Musculoso</option><option value="largo">Largo</option></select></label>
      <label>Traje <select data-k="traje"><option value="heroi">Discípulo</option><option value="monge">Monge Carmesim</option><option value="bandido">Bandido</option><option value="mestre">Mestre</option></select></label>
      <label>Pele <select data-k="pele"><option value="clara">Clara</option><option value="morena">Morena</option><option value="escura">Escura</option><option value="palida">Pálida</option></select></label>
      <a class="btn-ouro link-lab" href="./lab.html">Abrir o Laboratório de Corpos</a>
      <label>Qualidade gráfica <select data-k="qualidade"><option value="baixo">Baixa</option><option value="medio">Média</option><option value="alto">Alta</option></select></label>
      <label>Sensibilidade da câmera <input type="range" min="0.3" max="2.5" step="0.1" data-k="sensibilidade"></label>
      <label>Volume <input type="range" min="0" max="1" step="0.05" data-k="volume"></label>
      <label><input type="checkbox" data-k="efeitosReduzidos"> Reduzir partículas e tremor</label>
      <label><input type="checkbox" data-k="mostrarFps"> Mostrar FPS</label>
      <div class="acoes"><button class="btn-ouro" data-acao="salvar">Salvar agora</button><button class="btn-perigo" data-acao="reset">Apagar progresso</button></div>
      <p class="dica">Controles no PC: WASD move · mouse esquerdo/J ataca · K defende · Shift esquiva · Espaço pula · R corre · T trava alvo · M medita · H guarda/saca a arma · 1–4 técnicas · Z X C V B N Q F barra de itens · botão direito do mouse gira a câmera · I/Esc menu.</p>
      <p class="dica">Versão de teste 0.1.0 · save offline no aparelho.</p></div>`);
    for (const input of wrap.querySelectorAll('[data-k]')) {
      const k = input.dataset.k;
      if (input.type === 'checkbox') input.checked = !!cfg[k];
      else input.value = cfg[k];
      input.onchange = () => {
        const v = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
        g.setConfig(k, v);
      };
    }
    wrap.querySelector('[data-acao="salvar"]').onclick = () => g.toast(g.persist() ? 'Progresso salvo' : 'Não foi possível salvar');
    wrap.querySelector('[data-acao="reset"]').onclick = (e) => {
      if (e.target.dataset.confirmar) g.resetSave();
      else {
        e.target.dataset.confirmar = '1';
        e.target.textContent = 'Toque de novo para confirmar';
      }
    };
    this.body.appendChild(wrap);
  }
}
