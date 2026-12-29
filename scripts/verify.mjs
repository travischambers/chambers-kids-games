import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import postcss from 'postcss';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const GAMES_DIR = path.join(SRC_DIR, 'games');
const TESTS_ONLY = process.argv.includes('--tests-only');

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

function checkCssSyntax(filePath) {
  const rel = path.relative(ROOT, filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  try {
    postcss.parse(content, { from: rel });
  } catch (err) {
    const loc = err.line ? `:${err.line}${err.column ? `:${err.column}` : ''}` : '';
    fail(`${rel}${loc} CSS syntax error: ${err.reason || err.message}`);
  }
}

function checkGames() {
  if (!fs.existsSync(GAMES_DIR)) {
    fail('Missing src/games/ directory.');
    return;
  }

  const rootStyle = path.join(ROOT, 'src', 'style.css');
  if (fs.existsSync(rootStyle)) {
    checkCssSyntax(rootStyle);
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

    const metaBlockMatch = indexSrc.match(/export\s+(?:const|let|var)\s+meta\s*=\s*\{([\s\S]*?)\};/);
    const metaBlock = metaBlockMatch ? metaBlockMatch[1] : indexSrc;
    const categoryMatch = metaBlock.match(/\bcategory\s*:\s*['"]([^'"]+)['"]/);
    const validCategories = ['courses', 'racing', 'battles', 'studios', 'sandboxes'];
    if (!categoryMatch) {
      fail(`Game "${slug}" meta is missing "category" (${validCategories.join(' | ')})`);
    } else if (!validCategories.includes(categoryMatch[1])) {
      fail(`Game "${slug}" meta.category ("${categoryMatch[1]}") must be one of: ${validCategories.join(', ')}`);
    }

    const surfaceMatch = metaBlock.match(/\bsurface\s*:\s*['"]([^'"]+)['"]/);
    if (surfaceMatch && !['canvas', 'dom'].includes(surfaceMatch[1])) {
      fail(`Game "${slug}" meta.surface ("${surfaceMatch[1]}") must be "canvas" or "dom"`);
    }

    // Check all files in this game folder for isolation, safety, and CSS syntax
    const files = walkFiles(gameDir);
    for (const filePath of files) {
      const rel = path.relative(ROOT, filePath);
      if (filePath.endsWith('.css')) {
        checkCssSyntax(filePath);
      }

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

        // 3. Audio seam guardrail: games must use the public Audio interface, not private Web Audio nodes
        if (/\baudio\.(ctx|compressor|masterGain)\b/.test(line)) {
          fail(`${rel}:${lineNum} reaches into private audio internals. Use ctx.audio.playTone() or playSequence() instead.`);
        }
      });
    }
  }

  console.log(`Checked ${gameFolders.length} games in src/games/ (${gameFolders.join(', ')})`);
}

function runUnitTests() {
  if (!fs.existsSync(SRC_DIR)) return;
  const testFiles = walkFiles(SRC_DIR)
    .filter((f) => /\.test\.(js|mjs)$/.test(f))
    .sort();

  if (testFiles.length === 0) {
    console.log('No unit tests found.');
    return;
  }

  console.log(`Running ${testFiles.length} unit test suite(s)...`);
  for (const testFile of testFiles) {
    const rel = path.relative(ROOT, testFile);
    try {
      execFileSync(process.execPath, [testFile], { stdio: 'inherit', cwd: ROOT });
    } catch {
      fail(`Unit test suite failed: ${rel}`);
    }
  }
}

function checkBuild() {
  console.log('Running production build (vite build)...');
  try {
    execSync('npx vite build', { stdio: 'inherit', cwd: ROOT });
  } catch {
    fail('Production build (vite build) failed.');
  }
}

if (TESTS_ONLY) {
  runUnitTests();
} else {
  checkGames();
  if (errors.length === 0) {
    runUnitTests();
  }
  if (errors.length === 0) {
    checkBuild();
  }
}

if (errors.length > 0) {
  console.error('\n❌ Verification failed:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(TESTS_ONLY ? '\n✅ All game unit tests passed!' : '\n✅ All game checks, unit tests, and production build passed!');
