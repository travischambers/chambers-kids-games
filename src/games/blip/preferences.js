/**
 * Versioned local preferences storage for Blip.
 * Stores ONLY mix and mode preferences (never names, scores, roles, picks, or history).
 * Safe in private browsing and against corrupt/outdated storage.
 */

export const PREFS_KEY = 'blip.preferences.v2';

export const DRAW_MODES = ['surprise', 'pick3', 'choose'];
export const REVEAL_MODES = ['tap', 'hold'];

export function createDefaultPreferences(allCategoryIds = []) {
  return {
    version: 2,
    selectedCategoryIds: [...allCategoryIds],
    easyOnly: false,
    drawMode: 'surprise',
    keepScore: false,
    revealMode: 'tap',
    blipKnowsCategory: true, // Easy mode (true) = Blip sees category; Hard mode (false) = Blip knows nothing
    walkthroughSeen: false,
  };
}

export function sanitizePreferences(raw, allCategoryIds = []) {
  const defaults = createDefaultPreferences(allCategoryIds);
  if (!raw || typeof raw !== 'object') return defaults;

  const validSet = new Set(allCategoryIds);
  let selectedCategoryIds = defaults.selectedCategoryIds;
  if (Array.isArray(raw.selectedCategoryIds)) {
    const dedup = new Set();
    for (const id of raw.selectedCategoryIds) {
      if (typeof id === 'string' && validSet.has(id)) {
        dedup.add(id);
      }
    }
    selectedCategoryIds = Array.from(dedup);
    if (selectedCategoryIds.length === 0 && raw.selectedCategoryIds.length > 0) {
      selectedCategoryIds = [...allCategoryIds];
    }
  }

  return {
    version: 2,
    selectedCategoryIds,
    easyOnly: typeof raw.easyOnly === 'boolean' ? raw.easyOnly : defaults.easyOnly,
    drawMode: DRAW_MODES.includes(raw.drawMode) ? raw.drawMode : defaults.drawMode,
    keepScore: typeof raw.keepScore === 'boolean' ? raw.keepScore : defaults.keepScore,
    revealMode: REVEAL_MODES.includes(raw.revealMode) ? raw.revealMode : defaults.revealMode,
    blipKnowsCategory:
      typeof raw.blipKnowsCategory === 'boolean' ? raw.blipKnowsCategory : defaults.blipKnowsCategory,
    walkthroughSeen: typeof raw.walkthroughSeen === 'boolean' ? raw.walkthroughSeen : defaults.walkthroughSeen,
  };
}

import { createJsonStore } from '../../shared/storage.js';

function getStore(allCategoryIds) {
  return createJsonStore(PREFS_KEY, {
    defaultValue: () => createDefaultPreferences(allCategoryIds),
    sanitize: (raw) => sanitizePreferences(raw, allCategoryIds),
  });
}

export function loadPreferences(allCategoryIds = [], storage = null) {
  return getStore(allCategoryIds).load(storage);
}

export function savePreferences(prefs, allCategoryIds = [], storage = null) {
  const clean = sanitizePreferences(prefs, allCategoryIds);
  getStore(allCategoryIds).save(clean, storage);
  return clean;
}

export function resetPreferences(allCategoryIds = [], storage = null) {
  return getStore(allCategoryIds).reset(storage);
}
