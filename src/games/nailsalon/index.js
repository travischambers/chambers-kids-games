import { mountCanvasGame } from '../../shared/legacyAdapter.js';
import {
  createNailState,
  resetNailSalon,
  setupNailInput,
  updateNailSalon,
  renderNailSalon,
} from './game.js';

export const meta = {
  id: 'nailsalon',
  name: 'Nail Salon',
  icon: '💅',
  blurb: 'Base coat, polish, top coat, UV dryer, stickers, hair & makeup!',
  accent: '#ec4899',
  authors: ['Ava', 'Stella'],
  category: 'studios',
  order: 11,
};

export function mount(ctx) {
  return mountCanvasGame(ctx, {
    id: meta.id,
    createState: () => createNailState(),
    resetState: (g) => resetNailSalon(g),
    setupInput: setupNailInput,
    update: updateNailSalon,
    render: renderNailSalon,
  });
}
