import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createBuilderState,
  resetBuilder,
  resizeBuilder,
  setupBuilderInput,
  updateBuilder,
  renderBuilder,
  PALETTE,
} from './game.js';

export const meta = {
  id: 'builder',
  name: 'Block Builder',
  icon: '🧱',
  blurb: '2D block-building sandbox with a pink castle and animals.',
  accent: '#f472b6',
  authors: ['Family'],
  category: 'sandboxes',
  order: 9,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: () => createBuilderState(),
    resetState: (g) => resetBuilder(g),
    resizeState: (g) => resizeBuilder(g),
    setupInput: setupBuilderInput,
    update: updateBuilder,
    render: renderBuilder,
    palette: PALETTE,
    passEffectsToUpdate: false,
  });
}
