window.Tower = window.Tower || {};

(function (T) {
  'use strict';

  T.Screens = T.Screens || {};

  /* ---------- Config modular ---------- */

  // Para nova classe: registre em Tower.Heroes (heroes.js) e acrescente o id aqui.
  var CLASS_IDS = ['bastardo'];

  var NAME_MAX = 16;
  var FRAME_RATIO = 1; // altura do quadro idle = 100% da altura do palco

  var STAT_LABELS = [
    ['hp', 'HP'], ['recurso', 'Recurso'], ['acc', 'ACC'], ['crit', 'CRIT'],
    ['dmg', 'DMG'], ['dodge', 'DODGE'], ['prot', 'PROT'], ['spd', 'SPD']
  ];

  var current = null; // instância montada

  /* ---------- Util ---------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function cleanName(v) {
    return String(v || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  }

  function firstAttack(def) {
    for (var k in def.attacks) return def.attacks[k];
    return null;
  }

  /* ---------- Tela ---------- */

  // opts: { onStart(save) }
  function mount(root, opts) {
    unmount();
    opts = opts || {};

    var ids = CLASS_IDS.filter(function (id) { return !!T.Heroes.get(id); });
    if (!ids.length) throw new Error('Tower.Screens.Select: nenhuma classe registrada');

    var saved = T.Storage.load();
    var savedHero = saved && saved.hero ? saved.hero : null;
    var index = 0;
    if (savedHero) {
      var si = ids.indexOf(savedHero.classId);
      if (si >= 0) index = si;
    }

    /* DOM */
    var screen = el('div', 'sel');
    if (T.Assets.backgrounds && T.Assets.backgrounds.selecao) {
      // url() em variável CSS resolve relativo ao .css; resolve contra a página
      var bgUrl = new URL(T.Assets.backgrounds.selecao, document.baseURI).href;
      screen.style.setProperty('--sel-bg', 'url("' + bgUrl + '")');
      screen.classList.add('has-bg');
    }

    var stage = el('div', 'sel-stage');
    var msg = el('div', 'sel-stage-msg');
    msg.hidden = true;
    var pick = el('div', 'sel-pick');
    var prev = el('button', 'sel-arrow', '\u2039');
    var next = el('button', 'sel-arrow', '\u203A');
    var pickName = el('div', 'sel-pick-name');
    prev.type = 'button';
    next.type = 'button';
    prev.setAttribute('aria-label', 'Classe anterior');
    next.setAttribute('aria-label', 'Próxima classe');
    pick.appendChild(prev);
    pick.appendChild(pickName);
    pick.appendChild(next);
    pick.hidden = ids.length < 2;
    stage.appendChild(msg);
    stage.appendChild(pick);

    var panel = el('div', 'sel-panel');
    panel.appendChild(el('div', 'sel-title', 'Abyssal Tower'));
    panel.appendChild(el('div', 'sel-sub', 'Escolha seu herói'));

    var card = el('div', 'sel-card');
    var portraitBox = el('div', 'sel-portrait');
    var portrait = el('img');
    portrait.alt = '';
    portraitBox.appendChild(portrait);
    var info = el('div', 'sel-info');
    var className = el('div', 'sel-class');
    var attack = el('div', 'sel-attack');
    info.appendChild(className);
    info.appendChild(attack);
    card.appendChild(portraitBox);
    card.appendChild(info);
    panel.appendChild(card);

    var stats = el('div', 'sel-stats');
    panel.appendChild(stats);

    var field = el('div', 'sel-field');
    var label = el('label', null, 'Nome do herói');
    label.htmlFor = 'sel-name';
    var input = el('input', 'sel-input');
    input.id = 'sel-name';
    input.type = 'text';
    input.maxLength = NAME_MAX;
    input.placeholder = 'Digite um nome';
    input.autocomplete = 'off';
    input.autocapitalize = 'words';
    input.spellcheck = false;
    if (savedHero && savedHero.name) input.value = cleanName(savedHero.name);
    field.appendChild(label);
    field.appendChild(input);
    panel.appendChild(field);

    var startBtn = el('button', 'sel-start', 'Iniciar');
    startBtn.type = 'button';
    panel.appendChild(startBtn);

    var status = el('div', 'sel-status');
    panel.appendChild(status);

    screen.appendChild(stage);
    screen.appendChild(panel);
    root.appendChild(screen);

    /* Estado do sprite */
    var sprite = null;
    var heroEl = null;
    var token = 0;

    function setStatus(text, isErr) {
      status.textContent = text || '';
      status.className = 'sel-status' + (isErr ? ' err' : '');
    }

    function clearSprite() {
      if (sprite) { sprite.destroy(); sprite = null; }
      if (heroEl && heroEl.parentNode) heroEl.parentNode.removeChild(heroEl);
      heroEl = null;
    }

    function frameH(def) {
      return sprite.frameSize().h / (sprite.unit * (def.anims.idle.scale || 1));
    }

    function showSprite(def) {
      var my = ++token;
      clearSprite();
      msg.hidden = true;

      T.Animator.preload([def.anims.idle]).then(function () {
        if (my !== token || !current) return;

        heroEl = el('div', 'sel-hero');
        stage.appendChild(heroEl);
        sprite = T.Animator.create(heroEl, {
          height: stage.clientHeight * FRAME_RATIO
        });
        sprite.def = null;
        return sprite.play(def.anims.idle, { loop: true }).then(function () {
          if (my !== token || !heroEl) return;
          // força reflow e liga o fade-in
          void heroEl.offsetWidth;
          heroEl.classList.add('on');
        });
      }).catch(function (err) {
        if (my !== token) return;
        console.warn(err);
        msg.textContent = 'Falha ao carregar a imagem do herói.';
        msg.hidden = false;
      });
    }

    function onResize() {
      if (!sprite || !sprite.def) return;
      var def = T.Heroes.get(ids[index]);
      var fh = frameH(def);
      if (fh) sprite.setUnit((stage.clientHeight * FRAME_RATIO) / fh);
    }

    function renderClass() {
      var def = T.Heroes.get(ids[index]);

      pickName.textContent = def.name;
      portrait.src = def.portrait;
      className.textContent = def.classe;

      var atk = firstAttack(def);
      attack.textContent = '';
      if (atk) {
        attack.appendChild(el('b', null, atk.name + ': '));
        attack.appendChild(document.createTextNode(atk.desc));
      }

      stats.textContent = '';
      STAT_LABELS.forEach(function (s) {
        var box = el('div', 'sel-stat');
        box.appendChild(el('span', null, s[1]));
        box.appendChild(el('b', null, String(def.stats[s[0]] != null ? def.stats[s[0]] : 0)));
        stats.appendChild(box);
      });

      showSprite(def);
    }

    function go(step) {
      index = (index + step + ids.length) % ids.length;
      renderClass();
    }

    function refreshStart() {
      startBtn.disabled = !cleanName(input.value);
    }

    function start() {
      var name = cleanName(input.value);
      if (!name) { input.focus(); return; }

      if (saved && saved.floor > 1 &&
          !window.confirm('Já existe um save em andamento. Sobrescrever?')) {
        return;
      }

      var def = T.Heroes.get(ids[index]);
      var data = {
        v: 1,
        hero: {
          classId: def.id,
          classe: def.classe,
          name: name,
          stats: JSON.parse(JSON.stringify(def.stats))
        },
        floor: 1,
        createdAt: Date.now()
      };

      if (!T.Storage.save(data)) {
        setStatus('Não foi possível salvar. Verifique o armazenamento do navegador.', true);
        return;
      }

      saved = data;
      setStatus('Herói salvo. A torre aguarda, ' + name + '.');
      if (opts.onStart) opts.onStart(data);
    }

    /* Eventos */
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    input.addEventListener('input', function () { refreshStart(); setStatus(''); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); start(); }
    });
    startBtn.addEventListener('click', start);
    window.addEventListener('resize', onResize);

    current = {
      destroy: function () {
        token++;
        window.removeEventListener('resize', onResize);
        clearSprite();
        if (screen.parentNode) screen.parentNode.removeChild(screen);
      }
    };

    refreshStart();
    renderClass();
  }

  function unmount() {
    if (current) {
      current.destroy();
      current = null;
    }
  }

  T.Screens.Select = {
    classes: CLASS_IDS,
    mount: mount,
    unmount: unmount
  };
})(window.Tower);
