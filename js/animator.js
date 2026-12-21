window.Tower = window.Tower || {};

(function (T) {
  'use strict';

  var cache = {};

  function srcOf(item) {
    return typeof item === 'string' ? item : item.src;
  }

  function load(src) {
    if (cache[src]) return cache[src];
    cache[src] = new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () {
        delete cache[src];
        reject(new Error('Tower.Animator: falha ao carregar ' + src));
      };
      img.src = src;
    });
    return cache[src];
  }

  function preload(list) {
    return Promise.all(list.map(function (item) { return load(srcOf(item)); }));
  }

  /* ---------- Sprite ---------- */

  // opts: { unit, height, flip, anchor: 'foot' | 'center' }
  // unit   = px de tela por px da imagem fonte
  // height = altura em px da tela do 1º quadro (define unit no 1º play)
  function Sprite(parent, opts) {
    opts = opts || {};
    this.unit = opts.unit || 0;
    this.height = opts.height || 0;
    this.flip = !!opts.flip;
    this.anchor = opts.anchor || 'foot';
    this.def = null;
    this.img = null;
    this.frame = 0;
    this._token = 0;
    this._raf = 0;

    var el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.pointerEvents = 'none';
    el.style.backgroundRepeat = 'no-repeat';
    el.style.willChange = 'background-position';
    el.style.transformOrigin = '50% 50%';
    el.style.transform = this.flip ? 'scaleX(-1)' : 'none';
    this.el = el;
    parent.appendChild(el);
  }

  Sprite.prototype._layout = function () {
    var d = this.def, img = this.img;
    var fw = img.naturalWidth / d.cols;
    var fh = img.naturalHeight / d.rows;
    if (!this.unit) this.unit = this.height ? this.height / fh : 1;
    var k = this.unit * (d.scale || 1);
    var w = fw * k, h = fh * k;
    var s = this.el.style;

    this._fw = w;
    this._fh = h;
    s.width = w + 'px';
    s.height = h + 'px';
    s.backgroundImage = 'url("' + d.src + '")';
    s.backgroundSize = (img.naturalWidth * k) + 'px ' + (img.naturalHeight * k) + 'px';

    if (this.anchor === 'center') {
      s.left = '0px';
      s.top = '0px';
      s.bottom = 'auto';
      s.marginLeft = (-w / 2) + 'px';
      s.marginTop = (-h / 2) + 'px';
    } else {
      var foot = d.foot == null ? 1 : d.foot;
      s.left = '50%';
      s.top = 'auto';
      s.marginTop = '0px';
      s.marginLeft = (-w / 2) + 'px';
      s.bottom = (-(1 - foot) * h) + 'px';
    }
  };

  Sprite.prototype._draw = function (i) {
    var d = this.def;
    var col = i % d.cols;
    var row = Math.floor(i / d.cols);
    this.frame = i;
    this.el.style.backgroundPosition = (-col * this._fw) + 'px ' + (-row * this._fh) + 'px';
  };

  Sprite.prototype.setUnit = function (unit) {
    this.unit = unit;
    if (this.def && this.img) {
      this._layout();
      this._draw(this.frame);
    }
  };

  Sprite.prototype.frameSize = function () {
    return { w: this._fw || 0, h: this._fh || 0 };
  };

  // def: { src, cols, rows, frames?, fps?, durations?, loop?, foot?, scale? }
  // o:   { loop, fps, onFrame(i), onEnd(), from }
  Sprite.prototype.play = function (def, o) {
    var self = this;
    o = o || {};
    var token = ++this._token;
    cancelAnimationFrame(this._raf);

    return load(def.src).then(function (img) {
      if (token !== self._token) return;

      self.def = def;
      self.img = img;
      self._layout();

      var n = def.frames || def.cols * def.rows;
      var loop = o.loop != null ? o.loop : !!def.loop;
      var fps = o.fps || def.fps || 12;
      var ends = [];
      var acc = 0;
      for (var i = 0; i < n; i++) {
        acc += def.durations && def.durations[i] ? def.durations[i] : 1000 / fps;
        ends.push(acc);
      }
      var total = acc;
      var last = -1;
      var t0 = null;

      function emit(upTo) {
        for (var k = last + 1; k <= upTo; k++) {
          self._draw(k);
          if (o.onFrame) o.onFrame(k);
        }
        last = upTo;
      }

      function tick(ts) {
        if (token !== self._token) return;
        if (t0 === null) t0 = ts;
        var t = ts - t0;

        if (t >= total) {
          if (loop) {
            t = t % total;
            if (last >= n - 1) last = -1;
          } else {
            emit(n - 1);
            if (o.onEnd) o.onEnd();
            return;
          }
        }

        var f = 0;
        while (f < n - 1 && t >= ends[f]) f++;

        if (loop) {
          if (f !== last) {
            self._draw(f);
            if (o.onFrame) o.onFrame(f);
            last = f;
          }
        } else if (f > last) {
          emit(f);
        }
        self._raf = requestAnimationFrame(tick);
      }

      emit(o.from || 0);
      self._raf = requestAnimationFrame(tick);
    });
  };

  Sprite.prototype.stop = function () {
    this._token++;
    cancelAnimationFrame(this._raf);
  };

  Sprite.prototype.setFrame = function (i) {
    if (this.def) this._draw(i);
  };

  Sprite.prototype.show = function () { this.el.style.display = 'block'; };
  Sprite.prototype.hide = function () { this.el.style.display = 'none'; };

  Sprite.prototype.destroy = function () {
    this.stop();
    if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
  };

  /* ---------- FX por CSS/WAAPI (sem frame) ---------- */

  function anim(el, keyframes, ms, easing) {
    if (!el.animate) return Promise.resolve();
    var a = el.animate(keyframes, { duration: ms, easing: easing || 'ease-out', fill: 'none' });
    return a.finished.catch(function () {});
  }

  var fx = {
    flash: function (el, ms) {
      return anim(el, [
        { filter: 'none' },
        { filter: 'brightness(2.4) sepia(1) saturate(7) hue-rotate(-35deg)' },
        { filter: 'none' }
      ], ms || 240);
    },
    shake: function (el, px, ms) {
      var p = px || 10;
      return anim(el, [
        { transform: 'translateX(0)' },
        { transform: 'translateX(' + (-p) + 'px)' },
        { transform: 'translateX(' + p + 'px)' },
        { transform: 'translateX(' + (-p * 0.6) + 'px)' },
        { transform: 'translateX(' + (p * 0.6) + 'px)' },
        { transform: 'translateX(0)' }
      ], ms || 320, 'linear');
    },
    fade: function (el, ms) {
      var d = ms || 700;
      var p = anim(el, [
        { opacity: 1, filter: 'none' },
        { opacity: 0, filter: 'brightness(0.3) grayscale(1)' }
      ], d, 'ease-in');
      return p.then(function () { el.style.opacity = '0'; });
    }
  };

  T.Animator = {
    Sprite: Sprite,
    create: function (parent, opts) { return new Sprite(parent, opts); },
    load: load,
    preload: preload,
    fx: fx
  };
})(window.Tower);
