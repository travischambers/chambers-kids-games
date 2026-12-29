import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createCoasterState,
  resetCoaster,
  resizeCoaster,
  setupCoasterInput,
  updateCoaster,
  renderCoaster,
} from './game.js';

export const meta = {
  id: 'coaster',
  name: 'Roller Coaster',
  icon: '🎢',
  blurb: 'Reshape hills, blast through 3 loops, and crank the speed bar.',
  accent: '#facc15',
  authors: ['Family'],
  category: 'sandboxes',
  order: 6,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createCoasterState,
    resetState: resetCoaster,
    resizeState: resizeCoaster,
    setupInput: setupCoasterInput,
    update: updateCoaster,
    render: renderCoaster,
  });
}
