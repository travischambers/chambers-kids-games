import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createLionsState,
  resetLions,
  resizeLions,
  setupLionsInput,
  updateLions,
  renderLions,
} from './game.js';

export const meta = {
  id: 'lions',
  name: 'Lion Hunt',
  icon: '🦁',
  blurb: 'Two-player savanna hunt chasing scurrying farm animals.',
  accent: '#a3e635',
  authors: ['Rocky', 'Archie'],
  category: 'sandboxes',
  order: 10,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: () => createLionsState(),
    resetState: (g) => resetLions(g),
    resizeState: (g) => resizeLions(g),
    setupInput: setupLionsInput,
    update: updateLions,
    render: renderLions,
  });
}
