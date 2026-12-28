/**
 * Pure, rendering-independent Dice Roller logic.
 * Separates validation, rolling, scoring, formatting, favorites, and history.
 */

export const STANDARD_SIDES = Object.freeze([4, 6, 8, 10, 12, 20]);
export const MIN_SIDES = 4;
export const MAX_SIDES = 20;
export const MAX_TOTAL_DICE = 100;
export const MIN_MODIFIER = -999;
export const MAX_MODIFIER = 999;
export const MAX_HISTORY = 20;
export const ROLL_ANIM_MS = 350;
export const FAVORITES_STORAGE_KEY = 'ckg_dice_roller_favorites_v1';

export const QUICK_ROLLS = Object.freeze([
  Object.freeze({
    id: '1d6',
    label: '1d6',
    ariaLabel: 'Roll one six-sided die',
    config: Object.freeze({
      groups: Object.freeze([Object.freeze({ count: 1, sides: 6 })]),
      scoring: 'sum',
      modifier: 0,
    }),
  }),
  Object.freeze({
    id: '2d6',
    label: '2d6',
    ariaLabel: 'Roll two six-sided dice and sum them',
    config: Object.freeze({
      groups: Object.freeze([Object.freeze({ count: 2, sides: 6 })]),
      scoring: 'sum',
      modifier: 0,
    }),
  }),
  Object.freeze({
    id: '1d20',
    label: '1d20',
    ariaLabel: 'Roll one twenty-sided die',
    config: Object.freeze({
      groups: Object.freeze([Object.freeze({ count: 1, sides: 20 })]),
      scoring: 'sum',
      modifier: 0,
    }),
  }),
  Object.freeze({
    id: '2d20-high',
    label: '2d20 ↑',
    ariaLabel: 'Roll two d20s and keep the higher result.',
    config: Object.freeze({
      groups: Object.freeze([Object.freeze({ count: 2, sides: 20 })]),
      scoring: 'highest',
      modifier: 0,
    }),
  }),
]);

export function createDefaultConfig() {
  return {
    groups: [{ count: 1, sides: 6 }],
    scoring: 'sum',
    modifier: 0,
  };
}

export function cloneConfig(config) {
  return {
    groups: (config?.groups || []).map((g) => ({
      count: g.count,
      sides: g.sides,
    })),
    scoring: config?.scoring || 'sum',
    modifier: config?.modifier ?? 0,
  };
}

function isWholeNumberValue(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (!/^-?\d+$/.test(trimmed)) return false;
    return Number.isSafeInteger(Number(trimmed));
  }
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value);
}

/**
 * Validate a roll configuration before allocating dice or rolling.
 * Returns { ok: boolean, errors: string[], normalized: Config|null, totalDice: number }.
 */
export function validateConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { ok: false, errors: ['Invalid roll configuration.'], normalized: null, totalDice: 0 };
  }

  const rawGroups = Array.isArray(config.groups) ? config.groups : [];
  if (rawGroups.length === 0) {
    errors.push('Add at least one die group.');
  }

  const normalizedGroups = [];
  let totalDice = 0;

  rawGroups.forEach((g, idx) => {
    const groupLabel = rawGroups.length > 1 ? `Group ${idx + 1}: ` : '';
    if (!g || typeof g !== 'object') {
      errors.push(`${groupLabel}Invalid die group.`);
      return;
    }

    if (!isWholeNumberValue(g.count)) {
      errors.push(`${groupLabel}Enter a whole number of dice (1–${MAX_TOTAL_DICE}).`);
    } else {
      const count = Number(g.count);
      if (count < 1) {
        errors.push(`${groupLabel}Quantity must be at least 1.`);
      } else if (count > MAX_TOTAL_DICE) {
        errors.push(`${groupLabel}Quantity cannot exceed ${MAX_TOTAL_DICE}.`);
      }
      totalDice += Math.max(0, count);
    }

    if (!isWholeNumberValue(g.sides)) {
      errors.push(`${groupLabel}Sides must be a whole number from ${MIN_SIDES} to ${MAX_SIDES}.`);
    } else {
      const sides = Number(g.sides);
      if (sides < MIN_SIDES || sides > MAX_SIDES) {
        errors.push(`${groupLabel}Sides must be between ${MIN_SIDES} and ${MAX_SIDES}.`);
      }
    }

    if (isWholeNumberValue(g.count) && isWholeNumberValue(g.sides)) {
      normalizedGroups.push({ count: Number(g.count), sides: Number(g.sides) });
    }
  });

  if (totalDice > MAX_TOTAL_DICE) {
    errors.push(`Total dice across all groups cannot exceed ${MAX_TOTAL_DICE} (currently ${totalDice}).`);
  }

  const scoring = config.scoring;
  if (!['sum', 'highest', 'lowest'].includes(scoring)) {
    errors.push('Scoring rule must be Sum, Highest, or Lowest.');
  }

  let modifier = 0;
  if (!isWholeNumberValue(config.modifier)) {
    errors.push(`Modifier must be a whole number from ${MIN_MODIFIER} to +${MAX_MODIFIER}.`);
  } else {
    modifier = Number(config.modifier);
    if (modifier < MIN_MODIFIER || modifier > MAX_MODIFIER) {
      errors.push(`Modifier must be between ${MIN_MODIFIER} and +${MAX_MODIFIER}.`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, normalized: null, totalDice };
  }

  return {
    ok: true,
    errors: [],
    normalized: {
      groups: normalizedGroups,
      scoring,
      modifier,
    },
    totalDice,
  };
}

/**
 * Format signed modifier text (omitting 0).
 */
export function formatModifier(modifier, withSpaces = true) {
  if (!modifier) return '';
  if (modifier > 0) return withSpaces ? `+ ${modifier}` : `+${modifier}`;
  return withSpaces ? `− ${Math.abs(modifier)}` : `−${Math.abs(modifier)}`;
}

/**
 * Combine identical die sizes in the displayed formula without mutating groups.
 */
export function formatPoolFormula(groups) {
  const countsBySides = new Map();
  const order = [];
  for (const g of groups) {
    if (!countsBySides.has(g.sides)) {
      countsBySides.set(g.sides, 0);
      order.push(g.sides);
    }
    countsBySides.set(g.sides, countsBySides.get(g.sides) + g.count);
  }
  return order.map((sides) => `${countsBySides.get(sides)}d${sides}`).join(' + ');
}

/**
 * Format full readable formula string including scoring mode and modifier.
 */
export function formatFormula(config) {
  const pool = formatPoolFormula(config.groups || []);
  const mod = formatModifier(config.modifier || 0, true);
  if (config.scoring === 'highest') {
    return mod ? `Highest of ${pool} ${mod}` : `Highest of ${pool}`;
  }
  if (config.scoring === 'lowest') {
    return mod ? `Lowest of ${pool} ${mod}` : `Lowest of ${pool}`;
  }
  return mod ? `${pool} ${mod}` : pool;
}

/**
 * Default uniform integer die draw in [1, sides].
 */
export function defaultDrawDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Pure scoring function over drawn die faces.
 * For Highest / Lowest, keeps exactly one die across the entire pool;
 * on ties, keeps the first matching die.
 */
export function scoreRoll(faces, scoring = 'sum', modifier = 0) {
  const values = faces.map((f) => f.value);
  let keptIndices = [];
  let baseTotal = 0;

  if (values.length === 0) {
    return { keptIndices: [], baseTotal: 0, modifier, total: modifier, calculation: '' };
  }

  if (scoring === 'highest') {
    let bestIdx = 0;
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] > values[bestIdx]) bestIdx = i;
    }
    keptIndices = [bestIdx];
    baseTotal = values[bestIdx];
  } else if (scoring === 'lowest') {
    let bestIdx = 0;
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] < values[bestIdx]) bestIdx = i;
    }
    keptIndices = [bestIdx];
    baseTotal = values[bestIdx];
  } else {
    keptIndices = values.map((_, idx) => idx);
    baseTotal = values.reduce((sum, v) => sum + v, 0);
  }

  const total = baseTotal + modifier;
  const keptValues = keptIndices.map((idx) => values[idx]);
  let calculation = '';

  if (values.length > 1 || modifier !== 0) {
    const basePart = keptValues.join(' + ');
    const totalStr = total < 0 ? `−${Math.abs(total)}` : String(total);
    if (modifier > 0) {
      calculation = `${basePart} + ${modifier} = ${totalStr}`;
    } else if (modifier < 0) {
      calculation = `${basePart} − ${Math.abs(modifier)} = ${totalStr}`;
    } else if (keptValues.length > 1) {
      calculation = `${basePart} = ${totalStr}`;
    }
  }

  return {
    keptIndices,
    baseTotal,
    modifier,
    total,
    calculation,
  };
}

/**
 * Roll a validated configuration and return an immutable snapshot.
 * Throws if configuration is invalid.
 */
export function executeRoll(config, drawDie = defaultDrawDie) {
  const check = validateConfig(config);
  if (!check.ok) {
    throw new Error(check.errors[0] || 'Invalid roll configuration.');
  }
  const normalized = check.normalized;
  const faces = [];

  for (let gIdx = 0; gIdx < normalized.groups.length; gIdx += 1) {
    const g = normalized.groups[gIdx];
    for (let i = 0; i < g.count; i += 1) {
      const value = drawDie(g.sides);
      faces.push(Object.freeze({ sides: g.sides, value, groupIndex: gIdx }));
    }
  }

  const scored = scoreRoll(faces, normalized.scoring, normalized.modifier);
  return Object.freeze({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    config: Object.freeze({
      groups: Object.freeze(normalized.groups.map((g) => Object.freeze({ ...g }))),
      scoring: normalized.scoring,
      modifier: normalized.modifier,
    }),
    formula: formatFormula(normalized),
    faces: Object.freeze(faces),
    keptIndices: Object.freeze(scored.keptIndices),
    baseTotal: scored.baseTotal,
    modifier: scored.modifier,
    total: scored.total,
    calculation: scored.calculation,
  });
}

/**
 * Prepend a roll snapshot to history, keeping only the latest MAX_HISTORY entries.
 */
export function pushHistory(history, snapshot, limit = MAX_HISTORY) {
  return [snapshot, ...history].slice(0, limit);
}

/**
 * Summarize large pools into counts grouped by die size and face value.
 */
export function summarizeFaces(faces) {
  const bySides = new Map();
  for (const f of faces) {
    if (!bySides.has(f.sides)) bySides.set(f.sides, new Map());
    const counts = bySides.get(f.sides);
    counts.set(f.value, (counts.get(f.value) || 0) + 1);
  }
  const result = [];
  for (const [sides, counts] of bySides) {
    const entries = Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([value, count]) => ({ value, count }));
    result.push({ sides, entries });
  }
  return result;
}

/**
 * Safe favorites storage helpers that survive unavailable or corrupt localStorage.
 */
export function loadFavorites(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return [];
    const raw = store.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 32) : '';
      if (!name) continue;
      const check = validateConfig(item.config);
      if (!check.ok) continue;
      valid.push({
        id: typeof item.id === 'string' ? item.id : `fav-${valid.length}-${Date.now()}`,
        name,
        config: check.normalized,
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveFavorites(favorites, storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    store.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    return true;
  } catch {
    return false;
  }
}
