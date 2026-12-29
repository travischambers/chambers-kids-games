import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createBasketballState,
  resetBasketball,
  resizeBasketball,
  setupBasketballInput,
  updateBasketball,
  renderBasketball,
} from './game.js';

export const meta = {
  id: 'basketball',
  name: 'Basketball',
  icon: '🏀',
  blurb: 'Dribble, pass, and launch high-arc slam dunks in 1v1 hoops.',
  accent: '#fb923c',
  authors: ['Rocky'],
  category: 'battles',
  order: 3,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createBasketballState,
    resetState: (g, box) => resetBasketball(g, box, true),
    resizeState: resizeBasketball,
    setupInput: setupBasketballInput,
    update: updateBasketball,
    render: renderBasketball,
  });
}
