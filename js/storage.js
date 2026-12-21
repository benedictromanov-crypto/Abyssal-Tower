(function () {
  'use strict';
  window.Tower = window.Tower || {};

  var KEY = 'tower:save:v1';

  window.Tower.Storage = {
    KEY: KEY,

    save: function (data) {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
        return true;
      } catch (e) {
        console.warn('Tower.Storage.save falhou', e);
        return false;
      }
    },

    load: function () {
      try {
        var raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.warn('Tower.Storage.load falhou', e);
        return null;
      }
    },

    exists: function () {
      try {
        return localStorage.getItem(KEY) !== null;
      } catch (e) {
        return false;
      }
    },

    clear: function () {
      try {
        localStorage.removeItem(KEY);
        return true;
      } catch (e) {
        return false;
      }
    }
  };
})();
