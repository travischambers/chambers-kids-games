import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const GAMES_DIR = path.join(ROOT, 'src', 'games');

const errors = [];

function fail(msg) {
  errors.push(msg);
}

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(js|mjs|ts|jsx|tsx|css|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function checkGames() {
  if (!fs.existsSync(GAMES_DIR)) {
    fail('Missing src/games/ directory.');
    return;
  }

  const gameFolders = fs
    .readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  if (gameFolders.length === 0) {
    fail('No game folders found in src/games/.');
    return;
  }

  const seenIds = new Set();

  for (const slug of gameFolders) {
    const gameDir = path.join(GAMES_DIR, slug);
    const indexPath = path.join(gameDir, 'index.js');

    if (!fs.existsSync(indexPath)) {
      fail(`Game "${slug}" is missing src/games/${slug}/index.js`);
      continue;
    }

    const indexSrc = fs.readFileSync(indexPath, 'utf8');

    // Contract check: must export meta and mount
    if (!/export\s+(const|let|var)\s+meta\s*=/.test(indexSrc)) {
      fail(`Game "${slug}" must export "meta" in index.js`);
    }
    if (!/export\s+(async\s+)?function\s+mount\s*\(|export\s+const\s+mount\s*=/.test(indexSrc)) {
      fail(`Game "${slug}" must export "mount(ctx)" in index.js`);
    }

    // Check required meta fields
    const idMatch = indexSrc.match(/\bid\s*:\s*['"]([^'"]+)['"]/);
    if (!idMatch) {
      fail(`Game "${slug}" meta is missing a string "id" field`);
    } else {
      const id = idMatch[1];
      if (id !== slug) {
        fail(`Game "${slug}" meta.id ("${id}") must match its folder name ("${slug}")`);
      }
      if (seenIds.has(id)) {
        fail(`Duplicate game id "${id}"`);
      }
      seenIds.add(id);
    }

    for (const field of ['name', 'icon', 'blurb', 'accent']) {
      if (!new RegExp(`\\b${field}\\s*:\\s*['"\`]`).test(indexSrc)) {
        fail(`Game "${slug}" meta is missing "${field}"`);
      }
    }

    if (!/\bauthors\s*:\s*\[/.test(indexSrc)) {
      fail(`Game "${slug}" meta is missing "authors" array (first names only, e.g. ['Ava'])`);
    }

    // Check all files in this game folder for isolation & safety
    const files = walkFiles(gameDir);
    for (const filePath of files) {
      const rel = path.relative(ROOT, filePath);
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');

      lines.forEach((line, idx) => {
        const lineNum = idx + 1;

        // 1. No cross-game imports
        const importMatch = line.match(/(?:import|from)\s+['"]([^'"]+)['"]/);
        if (importMatch) {
          const spec = importMatch[1];
          if (spec.startsWith('.')) {
            const resolved = path.resolve(path.dirname(filePath), spec);
            if (resolved.startsWith(GAMES_DIR + path.sep)) {
              const targetSlug = path.relative(GAMES_DIR, resolved).split(path.sep)[0];
              if (targetSlug !== slug) {
                fail(`${rel}:${lineNum} imports from another game ("${targetSlug}"). Use src/shared/ instead.`);
              }
            }
          }
        }

        // 2. Public-site safety: no external network calls or external URLs in game code
        if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/.test(line)) {
          fail(`${rel}:${lineNum} uses a network API (${line.trim()}). Games must stay offline and self-contained.`);
        }
        if (/https?:\/\//i.test(line)) {
          fail(`${rel}:${lineNum} contains an external URL. Games must not load external assets or call external APIs.`);
        }
      });
    }
  }

  console.log(`Checked ${gameFolders.length} games in src/games/ (${gameFolders.join(', ')})`);
}

function checkBuild() {
  console.log('Running production build (vite build)...');
  try {
    execSync('npx vite build', { stdio: 'inherit', cwd: ROOT });
  } catch {
    fail('Production build (vite build) failed.');
  }
}

checkGames();
if (errors.length === 0) {
  checkBuild();
}

if (errors.length > 0) {
  console.error('\n❌ Verification failed:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('\n✅ All game checks and production build passed!');
