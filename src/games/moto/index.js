import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createMotoState,
  resetMoto,
  resizeMoto,
  setupMotoInput,
  updateMoto,
  renderMoto,
} from './game.js';

export const meta = {
  id: 'moto',
  name: 'Moto Stunt Arena',
  icon: '🏍️',
  blurb: 'Hit mega ramps, leap fire hoops, and land wild flips.',
  accent: '#ef4444',
  authors: ['Rocky'],
  category: 'racing',
  order: 7,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createMotoState,
    resetState: resetMoto,
    resizeState: resizeMoto,
    setupInput: setupMotoInput,
    update: updateMoto,
    render: renderMoto,
  });
}
