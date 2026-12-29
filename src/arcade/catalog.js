export const CATEGORIES = [
  { id: 'all', label: 'All Games' },
  { id: 'courses', label: 'Obstacle Courses' },
  { id: 'racing', label: 'Races & Stunts' },
  { id: 'battles', label: 'Battles & Sports' },
  { id: 'studios', label: 'Creative Studios' },
  { id: 'sandboxes', label: 'Sandboxes & Chaos' },
];

export const VALID_CATEGORY_IDS = CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);
const VALID_CATEGORY_SET = new Set(VALID_CATEGORY_IDS);

export function getGameCategory(meta) {
  if (meta?.category && VALID_CATEGORY_SET.has(meta.category)) {
    return meta.category;
  }
  return 'sandboxes';
}

export function getGameSurface(meta) {
  return meta?.surface === 'dom' ? 'dom' : 'canvas';
}

export function buildCatalog(moduleMap, { onInvalid } = {}) {
  const games = Object.entries(moduleMap)
    .map(([path, mod]) => {
      if (!mod?.meta?.id || typeof mod.mount !== 'function') {
        onInvalid?.(path);
        return null;
      }
      return {
        meta: mod.meta,
        mount: mod.mount,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const orderA = a.meta.order ?? 100;
      const orderB = b.meta.order ?? 100;
      if (orderA !== orderB) return orderA - orderB;
      return String(a.meta.name || '').localeCompare(String(b.meta.name || ''));
    });

  const byId = new Map(games.map((g) => [g.meta.id, g]));
  return { games, byId };
}

export function getUniqueCreators(games) {
  const seen = new Set();
  for (const { meta } of games) {
    for (const author of meta.authors || []) {
      seen.add(author);
    }
  }
  return Array.from(seen).sort();
}

export function getCategoryCounts(games) {
  const counts = { all: games.length };
  for (const id of VALID_CATEGORY_IDS) {
    counts[id] = 0;
  }
  for (const { meta } of games) {
    const cat = getGameCategory(meta);
    counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

export function filterGames(games, { category = 'all', creator = 'all' } = {}) {
  return games.filter(({ meta }) => {
    const catOk = category === 'all' || getGameCategory(meta) === category;
    const creatorOk =
      creator === 'all' || (Array.isArray(meta.authors) && meta.authors.includes(creator));
    return catOk && creatorOk;
  });
}

export function resolveGameIdFromSearch(search, byId) {
  const id = new URLSearchParams(search || '').get('game');
  if (!id || id === 'home' || !byId.has(id)) return null;
  return id;
}
