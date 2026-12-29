import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createCastleState,
  resetCastle,
  resizeCastle,
  setupCastleInput,
  updateCastle,
  renderCastle,
} from './game.js';

export const meta = {
  id: 'castle',
  name: 'Mountain Battle',
  icon: '⚔️',
  blurb: 'Defend the snowy pass with hero knights and friendly giants.',
  accent: '#60a5fa',
  authors: ['Rocky', 'Archie'],
  category: 'battles',
  order: 8,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: createCastleState,
    resetState: (g) => resetCastle(g),
    resizeState: (g) => resizeCastle(g),
    setupInput: setupCastleInput,
    update: updateCastle,
    render: renderCastle,
  });
}
