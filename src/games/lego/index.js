import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createLegoState,
  resetLego,
  resizeLego,
  setupLegoInput,
  updateLego,
  renderLego,
  LEGO_PALETTE,
} from './game.js';

export const meta = {
  id: 'lego',
  name: 'LEGO Castle',
  icon: '🏰',
  blurb: 'Build bricks, lock up bad guys in jails, and defend the throne.',
  accent: '#94a3b8',
  authors: ['Rocky', 'Archie'],
  category: 'battles',
  order: 1,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: () => createLegoState(),
    resetState: (g) => resetLego(g),
    resizeState: (g) => resizeLego(g),
    setupInput: setupLegoInput,
    update: updateLego,
    render: renderLego,
    palette: LEGO_PALETTE,
  });
}
