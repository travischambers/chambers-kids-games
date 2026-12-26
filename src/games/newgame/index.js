export const meta = {
  id: 'newgame',
  name: 'New Game',
  icon: '✨',
  blurb: 'A fresh blank canvas ready for your next invention!',
  accent: '#c084fc',
  authors: ['Ava'],
  order: 999,
};

export function mount(ctx) {
  let width = ctx.width;
  let height = ctx.height;

  return {
    render(drawCtx) {
      drawCtx.fillStyle = '#ffffff';
      drawCtx.fillRect(0, 0, width, height);
    },
    resize(nextW, nextH) {
      width = nextW;
      height = nextH;
    },
    destroy() {},
  };
}
