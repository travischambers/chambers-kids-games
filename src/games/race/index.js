import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createRaceState,
  resetRace,
  resizeRace,
  setupRaceInput,
  updateRace,
  renderRace,
} from './game.js';

export const meta = {
  id: 'race',
  name: 'Custom Car Race',
  icon: '🏎️',
  blurb: 'Design custom colors, wheels, wings, and boosts, then race!',
  accent: '#ff4fa3',
  authors: ['Family'],
  order: 5,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createRaceState,
    resetState: resetRace,
    resizeState: resizeRace,
    setupInput: setupRaceInput,
    update: updateRace,
    render: renderRace,
  });
}
