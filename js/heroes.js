window.Tower = window.Tower || {};

(function (T) {
  'use strict';

  var A = T.Assets;
  var registry = {};

  /* ---------- Definição modular: Guerreiro Bastardo ---------- */

  var bastardo = {
    id: 'bastardo',
    name: 'Guerreiro Bastardo',
    classe: 'Guerreiro Bastardo',
    portrait: A.heroes.bastardo.portrait,
    // valores base provisórios: ajustar no balanceamento
    stats: { hp: 40, recurso: 0, acc: 0, crit: 0, dmg: 6, dodge: 0, prot: 0, spd: 5 },
    equip: [],
    frameRatio: 0.9, // altura do quadro = 90% da altura da arena
    anims: {
      idle: A.heroes.bastardo.idle
    },
    attacks: {
      perfurar: {
        id: 'perfurar',
        name: 'Perfurar',
        icon: A.ui.skillPerfurar,
        desc: 'Estocada horizontal com avanço, golpe perfurante e recuo.',
        dmgMult: 1,
        accMod: 0,
        critMod: 0,
        anim: A.heroes.bastardo.perfurar,
        phases: { advance: 2, hit: 3, recoil: 5 }, // índices de frame
        reach: 0.55,   // fração da distância até o alvo percorrida no avanço
        vfx: A.vfx.perfurarImpacto,
        vfxHeight: 0.5 // fração da altura da arena
      }
    }
  };

  function register(def) { registry[def.id] = def; }
  function get(id) { return registry[id]; }

  function assetsOf(def) {
    var list = [def.portrait];
    var k;
    for (k in def.anims) list.push(def.anims[k]);
    for (k in def.attacks) {
      list.push(def.attacks[k].anim);
      if (def.attacks[k].vfx) list.push(def.attacks[k].vfx);
      list.push(def.attacks[k].icon);
    }
    return list;
  }

  function preload(id) {
    return T.Animator.preload(assetsOf(registry[id]));
  }

  /* ---------- Instância na arena ---------- */

  // opts: { left: '18%', bottom: '10%', frameRatio }
  function spawn(id, stage, opts) {
    var def = registry[id];
    opts = opts || {};
    if (!def) return Promise.reject(new Error('Tower.Heroes: herói desconhecido ' + id));

    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';

    var wrap = document.createElement('div');   // movimento (avanço/recuo)
    wrap.style.position = 'absolute';
    wrap.style.left = opts.left || '18%';
    wrap.style.bottom = opts.bottom || '10%';
    wrap.style.width = '0px';
    wrap.style.height = '0px';
    wrap.style.zIndex = '5';

    var body = document.createElement('div');   // reações CSS
    body.style.position = 'absolute';
    body.style.left = '0px';
    body.style.bottom = '0px';
    body.style.width = '0px';
    body.style.height = '0px';
    wrap.appendChild(body);
    stage.appendChild(wrap);

    var ratio = opts.frameRatio || def.frameRatio;
    var sprite = T.Animator.create(body, {
      height: stage.clientHeight * ratio
    });

    var hero = {
      def: def,
      el: wrap,
      sprite: sprite,
      busy: false,
      dead: false
    };

    function move(px, ms) {
      wrap.style.transition = 'transform ' + ms + 'ms ease-out';
      wrap.style.transform = 'translateX(' + px + 'px)';
    }

    function idleFrameH() {
      return sprite.frameSize().h / (sprite.unit * (def.anims.idle.scale || 1));
    }

    function onResize() {
      if (!sprite.def) return;
      var fh = idleFrameH();
      if (fh) sprite.setUnit((stage.clientHeight * ratio) / fh);
    }
    window.addEventListener('resize', onResize);

    hero.idle = function () {
      if (hero.dead) return Promise.resolve();
      return sprite.play(def.anims.idle, { loop: true });
    };

    hero.attack = function (attackId, target, cb) {
      cb = cb || {};
      var atk = def.attacks[attackId];
      if (!atk || hero.busy || hero.dead) return Promise.resolve(false);
      hero.busy = true;

      return new Promise(function (resolve) {
        var heroRect = sprite.el.getBoundingClientRect();
        var tRect = target.getBoundingClientRect();
        var gap = Math.max(0, tRect.left - heroRect.right);
        var dist = gap * atk.reach;
        var dur = atk.anim.durations || [];
        var ph = atk.phases;

        sprite.play(atk.anim, {
          loop: false,
          onFrame: function (i) {
            if (i === ph.advance) move(dist, dur[i] || 80);
            if (i === ph.hit) {
              hero._vfx(atk, target, stage);
              if (cb.onHit) cb.onHit();
            }
            if (i === ph.recoil) move(0, dur[i] || 130);
          },
          onEnd: function () {
            move(0, 0);
            hero.busy = false;
            hero.idle();
            if (cb.onEnd) cb.onEnd();
            resolve(true);
          }
        });
      });
    };

    hero._vfx = function (atk, target, stageEl) {
      if (!atk.vfx) return;
      var sRect = stageEl.getBoundingClientRect();
      var tRect = target.getBoundingClientRect();
      var holder = document.createElement('div');
      holder.style.position = 'absolute';
      holder.style.left = (tRect.left - sRect.left + tRect.width / 2) + 'px';
      holder.style.top = (tRect.top - sRect.top + tRect.height / 2) + 'px';
      holder.style.width = '0px';
      holder.style.height = '0px';
      holder.style.zIndex = '10';
      stageEl.appendChild(holder);

      var v = T.Animator.create(holder, {
        anchor: 'center',
        height: stageEl.clientHeight * atk.vfxHeight
      });
      v.play(atk.vfx, {
        loop: false,
        onEnd: function () {
          v.destroy();
          if (holder.parentNode) holder.parentNode.removeChild(holder);
        }
      });
    };

    // reações sem frame: 'hit' | 'dodge' | 'die'
    hero.react = function (type) {
      var fx = T.Animator.fx;
      if (type === 'hit') {
        return Promise.all([fx.flash(body), fx.shake(body)]);
      }
      if (type === 'dodge') {
        return body.animate
          ? body.animate([
              { transform: 'translateX(0)', opacity: 1 },
              { transform: 'translateX(-28px)', opacity: 0.55 },
              { transform: 'translateX(0)', opacity: 1 }
            ], { duration: 380, easing: 'ease-out' }).finished.catch(function () {})
          : Promise.resolve();
      }
      if (type === 'die') {
        hero.dead = true;
        sprite.stop();
        return fx.fade(body, 800);
      }
      return Promise.resolve();
    };

    hero.destroy = function () {
      window.removeEventListener('resize', onResize);
      sprite.destroy();
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    };

    return T.Animator.preload(assetsOf(def)).then(function () {
      return hero.idle();
    }).then(function () {
      return hero;
    });
  }

  register(bastardo);

  T.Heroes = {
    register: register,
    get: get,
    preload: preload,
    spawn: spawn
  };
})(window.Tower);
