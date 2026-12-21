window.Tower = window.Tower || {};

window.Tower.Assets = {
  heroes: {
    bastardo: {
      idle: {
        src: './assets/heroes/bastardo_idle.png',
        cols: 4, rows: 1, fps: 6,
        foot: 1, scale: 1
      },
      perfurar: {
        src: './assets/heroes/bastardo_perfurar.png',
        cols: 6, rows: 1, fps: 12,
        durations: [100, 140, 70, 120, 120, 130],
        foot: 1, scale: 1
      },
      portrait: './assets/ui/bastardo_retrato.png'
    }
  },
  backgrounds: {
    selecao: './assets/backgrounds/selecao.jpg'
  },
  ui: {
    skillPerfurar: './assets/ui/skill_perfurar.png'
  },
  vfx: {
    perfurarImpacto: {
      src: './assets/vfx/perfurar_impacto.png',
      cols: 4, rows: 1, fps: 16,
      foot: 1, scale: 1
    }
  }
};
