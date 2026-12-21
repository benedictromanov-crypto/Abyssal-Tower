window.Tower = window.Tower || {};

(function (T) {
  'use strict';

  function boot() {
    T.Screens.Select.mount(document.getElementById('app'), {
      onStart: function (save) {
        // Próxima fase (arena) entra aqui. Por ora só o save já está gravado.
        console.log('Tower: herói criado', save);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.Tower);
