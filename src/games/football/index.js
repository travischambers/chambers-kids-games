import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createFootballState,
  resetFootball,
  resizeFootball,
  setupFootballInput,
  updateFootball,
  renderFootball,
} from './game.js';

export const meta = {
  id: 'football',
  name: 'Football',
  icon: '🏈',
  blurb: '11v11 stadium action with spiral passes and kickoffs.',
  accent: '#22c55e',
  authors: ['Rocky'],
  category: 'battles',
  order: 4,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createFootballState,
    resetState: (g, box) => resetFootball(g, box, true),
    resizeState: resizeFootball,
    setupInput: setupFootballInput,
    update: updateFootball,
    render: renderFootball,
  });
}
