import { CONFIG } from './config.js';

/**
 * Custom HTML5 Canvas 2D renderer — science museum exhibit aesthetic.
 */
export function renderScene(ctx, width, height, state, nowSec) {
  const { box, entities, effects } = state;

  ctx.save();

  // Optional screen shake hook for future explosions/impacts
  if (effects.shake > 0.1) {
    const sx = (Math.random() - 0.5) * effects.shake;
    const sy = (Math.random() - 0.5) * effects.shake;
    ctx.translate(sx, sy);
  }

  // 1. Deep navy background with subtle radial illumination
  const bgGrad = ctx.createRadialGradient(
    box.cx,
    box.cy,
    Math.min(box.width, box.height) * 0.1,
    box.cx,
    box.cy,
    Math.max(width, height) * 0.78
  );
  bgGrad.addColorStop(0, CONFIG.colors.bgCenter);
  bgGrad.addColorStop(1, CONFIG.colors.bgOuter);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Interior chamber backdrop + scientific graph-paper grid
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.width, box.height);
  ctx.fillStyle = CONFIG.colors.boxFill;
  ctx.fill();
  ctx.clip();

  drawGrid(ctx, box);

  // 3. Motion trails (inside chamber so they clip cleanly at the walls)
  for (let i = 0; i < entities.length; i++) {
    drawTrail(ctx, entities[i], nowSec);
  }

  // 4. Impact pulse rings, particle bursts, and Arena Power Orbs
  drawPulses(ctx, effects);
  drawParticles(ctx, effects);
  drawOrbs(ctx, state.orbs, nowSec);

  // 5. Player nameplates scattered inside the grid
  drawNameplates(ctx, state.box, state.nameplates, state.winner, state.controlledId, nowSec, state.playMode);

  // 6. Entities (balls)
  for (let i = 0; i < entities.length; i++) {
    drawEntity(ctx, entities[i]);
  }

  // 6b. Giant comic pop texts on explosion / parry
  drawPopTexts(ctx, effects);

  ctx.restore();

  // 7. Softly illuminated four walls & corner precision marks (red pulse in Sudden Death)
  drawWalls(ctx, box, effects, state.arenaPhase === 3, nowSec);

  // 8. Top HUD pill, Phase Banner, and Overlays
  drawHudAndBanners(ctx, width, height, state, nowSec);

  if (state.phase === 'select') {
    drawFighterSelect(ctx, width, height, state, nowSec);
  } else if (state.phase === 'finished' && state.winner) {
    drawFinishOverlay(ctx, width, height, state, nowSec);
  } else {
    state.ui.selectCards = [];
    state.ui.rematchBtn = null;
    state.ui.fighterBtn = null;
  }

  ctx.restore();
}

function drawGrid(ctx, box) {
  const step = CONFIG.box.gridMinorStep;
  const majorEvery = CONFIG.box.gridMajorEvery;

  // Minor grid lines
  ctx.beginPath();
  let col = 0;
  for (let x = box.left + step; x < box.right; x += step) {
    col++;
    if (col % majorEvery !== 0) {
      const sx = Math.round(x) + 0.5;
      ctx.moveTo(sx, box.top);
      ctx.lineTo(sx, box.bottom);
    }
  }
  let row = 0;
  for (let y = box.top + step; y < box.bottom; y += step) {
    row++;
    if (row % majorEvery !== 0) {
      const sy = Math.round(y) + 0.5;
      ctx.moveTo(box.left, sy);
      ctx.lineTo(box.right, sy);
    }
  }
  ctx.strokeStyle = CONFIG.colors.gridMinor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Major grid lines
  ctx.beginPath();
  const majorStep = step * majorEvery;
  for (let x = box.left + majorStep; x < box.right; x += majorStep) {
    const sx = Math.round(x) + 0.5;
    ctx.moveTo(sx, box.top);
    ctx.lineTo(sx, box.bottom);
  }
  for (let y = box.top + majorStep; y < box.bottom; y += majorStep) {
    const sy = Math.round(y) + 0.5;
    ctx.moveTo(box.left, sy);
    ctx.lineTo(box.right, sy);
  }
  ctx.strokeStyle = CONFIG.colors.gridMajor;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawTrail(ctx, entity, nowSec) {
  const trail = entity.trail;
  if (!trail || trail.length < 2) return;

  const maxAge = CONFIG.trail.fadeDuration;
  const baseRadius = entity.radius;

  for (let i = 0; i < trail.length - 1; i++) {
    const p0 = trail[i];
    const p1 = trail[i + 1];
    const ageRatio = 1 - Math.min(1, (nowSec - p1.t) / maxAge);
    const indexRatio = (i + 1) / trail.length;
    const strength = ageRatio * indexRatio;
    if (strength <= 0.01) continue;

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = `rgba(${entity.colors.trailRgb || CONFIG.colors.trailRgb}, ${(strength * 0.36).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, baseRadius * 1.15 * strength);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawParticles(ctx, effects) {
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    const t = pt.age / pt.duration;
    const alpha = Math.max(0, 1 - t);
    const size = Math.max(1.5, (pt.radius || 4) * (1 - t * 0.45));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.fillStyle = pt.color || CONFIG.colors.ballCore;
    if (pt.shape === 'rect') {
      ctx.rotate(pt.rotation || 0);
      ctx.fillRect(-size, -size * 0.55, size * 2, size * 1.1);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPopTexts(ctx, effects) {
  if (!effects.popTexts || effects.popTexts.length === 0) return;
  for (let i = 0; i < effects.popTexts.length; i++) {
    const txt = effects.popTexts[i];
    const t = txt.age / txt.duration;
    const popScale = t < 0.16 ? 0.4 + (t / 0.16) * 0.9 : 1.3 - (t - 0.16) * 0.35;
    const alpha = t < 0.65 ? 1 : Math.max(0, (1 - t) / 0.35);

    ctx.save();
    ctx.translate(txt.x, txt.y);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = alpha;
    ctx.font = '900 38px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10, 16, 32, 0.92)';
    ctx.strokeText(txt.text, 0, 0);
    ctx.shadowColor = txt.color || '#ffd166';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff3b0';
    ctx.fillText(txt.text, 0, 0);
    ctx.restore();
  }
}

function drawOrbs(ctx, orbs, nowSec) {
  if (!orbs || orbs.length === 0) return;
  for (let i = 0; i < orbs.length; i++) {
    const orb = orbs[i];
    ctx.save();
    ctx.translate(orb.x, orb.y);
    if (!orb.ready) {
      // Telegraphed warning ring before spawning
      const t = Math.min(1, orb.age / 1.2);
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 16);
      ctx.strokeStyle = orb.color;
      ctx.globalAlpha = 0.35 + pulse * 0.45;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, orb.r * (1.8 - t * 0.7), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, orb.r * 0.75, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t);
      ctx.stroke();
    } else {
      const bob = Math.sin(nowSec * 5 + i * 2) * 3;
      ctx.translate(0, bob);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, orb.r * 2.1);
      glow.addColorStop(0, orb.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = orb.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(orb.icon, 0, 1);
    }
    ctx.restore();
  }
}

function drawNameplates(ctx, box, nameplates, winner, controlledId, nowSec, playMode) {
  if (!nameplates || nameplates.length === 0) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < nameplates.length; i++) {
    const np = nameplates[i];
    if (np.out) continue; // Blown up!

    // Dash afterimages
    if (np.dashTrails && np.dashTrails.length > 0) {
      for (const tr of np.dashTrails) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, tr.life * 2.0);
        ctx.fillStyle = np.color;
        ctx.beginPath();
        ctx.roundRect(tr.x, tr.y, tr.w, tr.h, 12);
        ctx.fill();
        ctx.restore();
      }
    }

    const isWinner = winner && winner.id === np.id;
    const r = np.rect;
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    const damage = (np.maxLives || 3) - (np.lives ?? 3); // 0 = intact, 1 = cracked, 2 = crumbling
    const wobble = np.wobble || 0;

    ctx.save();
    // Slight shake/tilt as it takes damage or gets hit
    if (wobble > 0.01 || damage > 0) {
      ctx.translate(cx, cy);
      const tilt = (damage === 1 ? -0.04 : damage === 2 ? 0.08 : 0) + Math.sin(nowSec * 55) * wobble * 0.16;
      const shakeX = Math.sin(nowSec * 68) * wobble * 5;
      ctx.translate(shakeX, 0);
      ctx.rotate(tilt);
      ctx.translate(-cx, -cy);
    }

    const radius = 12;
    ctx.beginPath();
    if (damage === 2) {
      // Heavily chipped/crumbling polygon silhouette
      ctx.moveTo(r.x + 8, r.y + 4);
      ctx.lineTo(r.x + r.w * 0.35, r.y);
      ctx.lineTo(r.x + r.w * 0.52, r.y + 6);
      ctx.lineTo(r.x + r.w - 10, r.y + 2);
      ctx.lineTo(r.x + r.w, r.y + 14);
      ctx.lineTo(r.x + r.w - 6, r.y + r.h * 0.55);
      ctx.lineTo(r.x + r.w - 2, r.y + r.h - 6);
      ctx.lineTo(r.x + r.w * 0.65, r.y + r.h);
      ctx.lineTo(r.x + r.w * 0.42, r.y + r.h - 7);
      ctx.lineTo(r.x + 12, r.y + r.h - 2);
      ctx.lineTo(r.x + 2, r.y + r.h - 12);
      ctx.lineTo(r.x + 6, r.y + r.h * 0.45);
      ctx.closePath();
    } else if (damage === 1) {
      // Lightly chipped corner silhouette
      ctx.moveTo(r.x + radius, r.y);
      ctx.lineTo(r.x + r.w - 14, r.y);
      ctx.lineTo(r.x + r.w - 6, r.y + 7);
      ctx.lineTo(r.x + r.w, r.y + 14);
      ctx.lineTo(r.x + r.w, r.y + r.h - radius);
      ctx.quadraticCurveTo(r.x + r.w, r.y + r.h, r.x + r.w - radius, r.y + r.h);
      ctx.lineTo(r.x + radius, r.y + r.h);
      ctx.quadraticCurveTo(r.x, r.y + r.h, r.x, r.y + r.h - radius);
      ctx.lineTo(r.x, r.y + radius);
      ctx.quadraticCurveTo(r.x, r.y, r.x + radius, r.y);
      ctx.closePath();
    } else {
      ctx.roundRect(r.x, r.y, r.w, r.h, radius);
    }

    if (np.id === controlledId && !isWinner) {
      // Crisp outer ring showing controlled fighter + parry/dash readiness in Arena mode
      ctx.save();
      ctx.strokeStyle = np.dashInvuln > 0 ? '#38bdf8' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = np.dashInvuln > 0 ? 3.5 : 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 15);
      ctx.stroke();
      ctx.setLineDash([]);

      if (playMode === 'arena') {
        const parryReady = (np.parryCooldown || 0) <= 0;
        const dashReady = (np.dashCooldown || 0) <= 0;
        const pillW = 108;
        const pillH = 18;
        const px = r.x + (r.w - pillW) * 0.5;
        const py = r.y - 44;
        ctx.fillStyle = 'rgba(6, 12, 24, 0.8)';
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, pillH, 9);
        ctx.fill();
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = parryReady ? '#7dd3fc' : 'rgba(148, 163, 184, 0.5)';
        ctx.fillText(parryReady ? '⚡PARRY' : '· · ·', px + pillW * 0.27, py + pillH * 0.5 + 0.5);
        ctx.fillStyle = dashReady ? '#fde047' : 'rgba(148, 163, 184, 0.5)';
        ctx.fillText(dashReady ? '💨DASH' : '· · ·', px + pillW * 0.74, py + pillH * 0.5 + 0.5);
      }
      ctx.restore();
    }

    if (isWinner) {
      const pulse = 0.7 + 0.3 * Math.sin(nowSec * 6);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 20 * pulse;
      ctx.fillStyle = 'rgba(65, 50, 14, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.globalAlpha = damage === 2 ? 0.78 : damage === 1 ? 0.9 : 1;
      ctx.shadowColor = np.color;
      ctx.shadowBlur = damage === 2 ? 6 : 16;
      const boxGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      boxGrad.addColorStop(0, np.color);
      boxGrad.addColorStop(1, np.bg || np.color);
      ctx.fillStyle = boxGrad;
      ctx.fill();
      ctx.strokeStyle = wobble > 0.2 ? '#ffffff' : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Draw dark jagged crack lines when damaged
    if (damage >= 1 && !isWinner) {
      ctx.save();
      ctx.strokeStyle = 'rgba(8, 14, 28, 0.85)';
      ctx.lineWidth = damage === 2 ? 2.6 : 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // First crack (top-right inward)
      ctx.moveTo(r.x + r.w - 18, r.y + 1);
      ctx.lineTo(r.x + r.w - 28, r.y + 14);
      ctx.lineTo(r.x + r.w - 22, r.y + 24);
      ctx.lineTo(r.x + r.w - 34, r.y + 34);
      if (damage === 2) {
        // Major second crack across the left/center
        ctx.moveTo(r.x + 16, r.y + 2);
        ctx.lineTo(r.x + 30, r.y + 18);
        ctx.lineTo(r.x + 24, r.y + 29);
        ctx.lineTo(r.x + 42, r.y + r.h - 2);
        // Horizontal fracture branch
        ctx.moveTo(r.x + 30, r.y + 18);
        ctx.lineTo(r.x + 62, r.y + 22);
        ctx.lineTo(r.x + 74, r.y + 15);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowBlur = 0;
    ctx.font = np.font || '700 20px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.fillStyle = isWinner ? '#ffe599' : (np.textColor || '#ffffff');
    ctx.fillText(np.name, cx, cy + (np.font ? 1 : -1));

    // Three tiny life dots along the bottom edge
    const maxLives = np.maxLives || 3;
    const lives = np.lives ?? 3;
    const dotGap = 11;
    const startX = cx - ((maxLives - 1) * dotGap) * 0.5;
    const dotY = r.y + r.h - 7;
    for (let d = 0; d < maxLives; d++) {
      ctx.beginPath();
      ctx.arc(startX + d * dotGap, dotY, 3, 0, Math.PI * 2);
      if (d < lives) {
        ctx.fillStyle = isWinner ? '#ffe599' : '#ffffff';
      } else {
        ctx.fillStyle = 'rgba(10, 16, 30, 0.5)';
      }
      ctx.fill();
    }

    ctx.restore();

    // Archie's orbiting protective shield balls!
    if (np.shields && np.shields.length > 0 && !isWinner) {
      for (let s = 0; s < np.shields.length; s++) {
        const sh = np.shields[s];
        if (!sh.active) continue;
        ctx.save();
        ctx.translate(sh.x, sh.y);

        // Soft glowing energy halo
        const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, sh.radius * 2);
        sg.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
        sg.addColorStop(0.5, np.color);
        sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, sh.radius * 2, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glossy orb
        ctx.fillStyle = '#f8fcff';
        ctx.strokeStyle = np.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, sh.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }
  }

  ctx.restore();
}

function drawWinnerBanner(ctx, box, winner, nowSec) {
  const pulse = 1 + 0.03 * Math.sin(nowSec * 5);
  ctx.save();
  ctx.translate(box.cx, box.cy);
  ctx.scale(pulse, pulse);

  const label = `${winner.name.toUpperCase()} WINS!`;
  ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
  const tw = ctx.measureText(label).width;
  const bw = tw + 56;
  const bh = 68;

  ctx.shadowColor = 'rgba(255, 209, 102, 0.45)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(11, 22, 44, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe599';
  ctx.fillText(label, 0, 2);

  ctx.restore();
}

function drawPulses(ctx, effects) {
  for (let i = 0; i < effects.pulses.length; i++) {
    const p = effects.pulses[i];
    if (p.age < 0) continue;
    const t = p.age / p.duration;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const radius = 8 + p.maxRadius * easeOut;
    const alpha = (1 - t) * (1 - t) * 0.65 * Math.min(1.2, p.intensity);

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = p.color && p.color.startsWith('#') ? p.color : `rgba(${CONFIG.colors.trailRgb}, ${alpha.toFixed(3)})`;
    ctx.globalAlpha = p.color && p.color.startsWith('#') ? alpha : 1;
    ctx.lineWidth = Math.max(1, 3.8 * (1 - t));
    ctx.stroke();

    // Soft inner glow flash right at the contact point
    if (t < 0.45) {
      const coreAlpha = (1 - t / 0.45) * 0.35 * Math.min(1.2, p.intensity);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34);
      glow.addColorStop(0, `rgba(255, 190, 224, ${coreAlpha.toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 90, 170, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawEntity(ctx, entity) {
  if (entity.type !== 'ball') return;

  const { x, y } = entity.body.position;
  const baseR = entity.radius;
  const pulse = entity.pulseScale || 0;
  const r = baseR * (1 + pulse * 0.06);

  ctx.save();
  ctx.translate(x, y);

  // Subtle ambient glow behind the ball
  const glowRadius = r * (entity.isGrabbed ? 2.6 : 2.25);
  const ambient = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, glowRadius);
  ambient.addColorStop(0, entity.colors.glow);
  ambient.addColorStop(0.55, `rgba(${entity.colors.trailRgb || CONFIG.colors.trailRgb}, 0.14)`);
  ambient.addColorStop(1, `rgba(${entity.colors.trailRgb || CONFIG.colors.trailRgb}, 0)`);
  ctx.fillStyle = ambient;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Tactile squash/stretch briefly on impact
  if (pulse > 0.01) {
    const angle = entity.lastImpactAngle || 0;
    const squash = 1 - pulse * 0.11;
    const stretch = 1 + pulse * 0.09;
    ctx.rotate(angle);
    ctx.scale(squash, stretch);
    ctx.rotate(-angle);
  }

  // Main dimensional sphere shading
  const sphereGrad = ctx.createRadialGradient(
    -r * 0.32,
    -r * 0.34,
    r * 0.08,
    0,
    0,
    r
  );
  sphereGrad.addColorStop(0, entity.colors.highlight);
  sphereGrad.addColorStop(0.28, entity.colors.core);
  sphereGrad.addColorStop(0.84, entity.colors.mid || '#d91f7a');
  sphereGrad.addColorStop(1, entity.colors.shadow);

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = sphereGrad;
  ctx.fill();

  // Subtle lower warm rim light for depth
  ctx.strokeStyle = entity.colors.rim;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Crisp glossy specular highlight
  ctx.save();
  ctx.translate(-r * 0.32, -r * 0.34);
  ctx.rotate(-0.55);
  const specGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  specGrad.addColorStop(0.5, 'rgba(255, 225, 228, 0.25)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.34, r * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Owner initial / emblem so everyone can instantly spot their own ball
  if (entity.label) {
    ctx.font = entity.labelFont || `800 ${Math.round(r * 0.72)}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 4;
    ctx.fillText(entity.label, 0, 1);
    ctx.shadowBlur = 0;
  }

  // Subtle tactile ring when held/grabbed
  if (entity.isGrabbed) {
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 210, 215, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawWalls(ctx, box, effects, isSuddenDeath = false, nowSec = 0) {
  ctx.save();

  // Soft outer glow around the 4 solid walls (pulses red in Sudden Death)
  const sdPulse = isSuddenDeath ? 0.55 + 0.45 * Math.sin(nowSec * 9) : 0;
  ctx.shadowColor = isSuddenDeath ? `rgba(248, 113, 113, ${(0.5 + sdPulse * 0.45).toFixed(2)})` : CONFIG.colors.wallGlow;
  ctx.shadowBlur = isSuddenDeath ? 22 : 16;
  ctx.strokeStyle = isSuddenDeath ? `rgba(252, 165, 165, ${(0.72 + sdPulse * 0.28).toFixed(2)})` : CONFIG.colors.wallCore;
  ctx.lineWidth = isSuddenDeath ? 3 : 2;
  ctx.strokeRect(box.x, box.y, box.width, box.height);

  // Sharp inner highlight edge without shadow
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(210, 235, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(box.x + 1, box.y + 1, box.width - 2, box.height - 2);

  // Localized luminous flashes where the ball strikes a wall
  for (let i = 0; i < effects.wallFlashes.length; i++) {
    const f = effects.wallFlashes[i];
    const t = f.age / f.duration;
    const alpha = (1 - t) * (1 - t) * 0.95 * Math.min(1.2, f.intensity);
    const halfSpan = f.spread * (0.45 + 0.55 * t);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = 'rgba(255, 100, 180, 0.85)';
    ctx.shadowBlur = 14;

    let grad;
    if (f.side === 'top' || f.side === 'bottom') {
      const y = f.side === 'top' ? box.top : box.bottom;
      const x1 = Math.max(box.left, f.x - halfSpan);
      const x2 = Math.min(box.right, f.x + halfSpan);
      grad = ctx.createLinearGradient(x1, y, x2, y);
      grad.addColorStop(0, 'rgba(255, 120, 190, 0)');
      grad.addColorStop(0.5, `rgba(255, 200, 230, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 120, 190, 0)');
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    } else {
      const x = f.side === 'left' ? box.left : box.right;
      const y1 = Math.max(box.top, f.y - halfSpan);
      const y2 = Math.min(box.bottom, f.y + halfSpan);
      grad = ctx.createLinearGradient(x, y1, x, y2);
      grad.addColorStop(0, 'rgba(255, 120, 190, 0)');
      grad.addColorStop(0.5, `rgba(255, 200, 230, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 120, 190, 0)');
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle scientific corner brackets
  const c = CONFIG.box.cornerLength;
  ctx.strokeStyle = CONFIG.colors.wallCorner;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(box.left, box.top + c);
  ctx.lineTo(box.left, box.top);
  ctx.lineTo(box.left + c, box.top);
  // Top-right
  ctx.moveTo(box.right - c, box.top);
  ctx.lineTo(box.right, box.top);
  ctx.lineTo(box.right, box.top + c);
  // Bottom-right
  ctx.moveTo(box.right, box.bottom - c);
  ctx.lineTo(box.right, box.bottom);
  ctx.lineTo(box.right - c, box.bottom);
  // Bottom-left
  ctx.moveTo(box.left + c, box.bottom);
  ctx.lineTo(box.left, box.bottom);
  ctx.lineTo(box.left, box.bottom - c);
  ctx.stroke();

  ctx.restore();
}


const MOVE_DESC = {
  zigzag: 'Zigzag Jukes',
  curve: 'Swirl Curves',
  hop: 'Sparkle Hops',
  wave: 'Sine Waves',
  turbo: 'Turbo Bursts',
};

function drawHudAndBanners(ctx, width, height, state, nowSec) {
  ctx.save();
  // Top-center clickable Mode / Score pill
  const modeLabel = state.playMode === 'arena' ? `ARENA • PHASE ${state.arenaPhase} • ★ ${state.score}` : 'CLASSIC SANDBOX';
  const switchLabel = state.playMode === 'arena' ? '[Sandbox]' : '[Arena]';
  const text = `${modeLabel}   ${switchLabel}`;
  ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  const bw = Math.min(width - 220, Math.max(210, ctx.measureText(text).width + 28));
  const bx = (width - bw) * 0.5;
  const by = 8;
  const bh = 28;
  state.ui.modeBtn = { x: bx, y: by, w: bw, h: bh };

  ctx.fillStyle = 'rgba(11, 22, 44, 0.88)';
  ctx.strokeStyle = state.arenaPhase === 3 && state.playMode === 'arena' ? '#f87171' : '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width * 0.5, by + bh * 0.5 + 0.5);

  // Phase transition announcement banner
  if (state.phaseBannerTimer > 0 && state.phase === 'playing') {
    const alpha = Math.min(1, state.phaseBannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 18px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(6, 12, 24, 0.92)';
    ctx.strokeText(state.phaseBanner, width * 0.5, state.box.top + 30);
    ctx.fillStyle = state.arenaPhase === 3 ? '#fca5a5' : '#fde047';
    ctx.fillText(state.phaseBanner, width * 0.5, state.box.top + 30);
    ctx.restore();
  }

  // Subtle controls hint during first 7 seconds of Arena mode
  if (state.playMode === 'arena' && state.phase === 'playing' && state.simTimeSec < 7.5) {
    const fade = state.simTimeSec > 5.5 ? Math.max(0, (7.5 - state.simTimeSec) / 2) : 1;
    ctx.save();
    ctx.globalAlpha = fade * 0.9;
    const hint = 'Move: WASD / Arrows (or Drag)  •  Parry: Click / E  •  Dash: Shift / Right-Click';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const hw = Math.min(width - 40, ctx.measureText(hint).width + 24);
    ctx.fillStyle = 'rgba(11, 22, 44, 0.8)';
    ctx.beginPath();
    ctx.roundRect((width - hw) * 0.5, height - 48, hw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.fillText(hint, width * 0.5, height - 35);
    ctx.restore();
  }

  ctx.restore();
}

function drawFighterSelect(ctx, width, height, state, nowSec) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(0, 0, width, height);

  const panelW = Math.min(680, width - 32);
  const panelH = Math.min(340, height - 96);
  const px = (width - panelW) * 0.5;
  const py = (height - panelH) * 0.5;

  ctx.fillStyle = 'rgba(13, 26, 51, 0.96)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 22);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 28px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('⚡ PICK YOUR FIGHTER ⚡', width * 0.5, py + 42);

  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Parry enemy balls right before impact to fire a supercharged counter-shot!', width * 0.5, py + 72);

  const fighters = CONFIG.nameplates;
  const gap = 12;
  const cardW = Math.min(116, (panelW - 44 - gap * (fighters.length - 1)) / fighters.length);
  const cardH = 148;
  const totalW = fighters.length * cardW + (fighters.length - 1) * gap;
  const startX = (width - totalW) * 0.5;
  const cardY = py + 102;

  state.ui.selectCards = [];

  for (let i = 0; i < fighters.length; i++) {
    const f = fighters[i];
    const cx = startX + i * (cardW + gap);
    const rect = { x: cx, y: cardY, w: cardW, h: cardH };
    state.ui.selectCards.push({ id: f.id, rect });

    const isSelected = state.controlledId === f.id;
    const wins = state.records.wins[f.id] || 0;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = f.color;
    ctx.lineWidth = isSelected ? 3.5 : 2;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = isSelected ? 16 : 6;
    ctx.beginPath();
    ctx.roundRect(cx, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Mini ball preview
    const br = 22;
    const bcy = cardY + 42;
    const grad = ctx.createRadialGradient(cx + cardW * 0.5 - 6, bcy - 6, 3, cx + cardW * 0.5, bcy, br);
    grad.addColorStop(0, f.ball.highlight);
    grad.addColorStop(0.45, f.color);
    grad.addColorStop(1, f.ball.shadow);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + cardW * 0.5, bcy, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.ball.label, cx + cardW * 0.5, bcy + 1);

    // Name
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(f.name, cx + cardW * 0.5, cardY + 84);

    // Signature move
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(MOVE_DESC[f.ball.move] || '', cx + cardW * 0.5, cardY + 104);

    // Family Crowns
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`👑 ${wins}`, cx + cardW * 0.5, cardY + 128);
    ctx.restore();
  }

  // Footer Best Score & hotkey hint
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  const bestStr = state.records.bestScore > 0 ? `Best Arena Score: ★ ${state.records.bestScore}   •   ` : '';
  ctx.fillText(`${bestStr}Click a fighter or press 1–5 to battle!`, width * 0.5, py + panelH - 28);

  ctx.restore();
}

function drawFinishOverlay(ctx, width, height, state, nowSec) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 24, 0.76)';
  ctx.fillRect(0, 0, width, height);

  const cardW = Math.min(480, width - 36);
  const cardH = state.playMode === 'arena' ? 320 : 210;
  const cx = (width - cardW) * 0.5;
  const cy = (height - cardH) * 0.5;

  ctx.fillStyle = 'rgba(13, 26, 51, 0.96)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cardW, cardH, 22);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const isPlayerWin = state.winner.id === state.controlledId;
  const title =
    state.playMode === 'arena' && isPlayerWin
      ? `👑 ${state.winner.name.toUpperCase()} WINS! 👑`
      : `${state.winner.name.toUpperCase()} WINS THE ARENA!`;

  ctx.font = '900 26px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(title, width * 0.5, cy + 40);

  if (state.playMode === 'arena') {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = state.isNewBest ? '#4ade80' : '#f8fafc';
    const scoreLine = state.isNewBest
      ? `Arena Score: ★ ${state.score}  •  NEW BEST!`
      : `Arena Score: ★ ${state.score}  •  Best: ★ ${state.records.bestScore}`;
    ctx.fillText(scoreLine, width * 0.5, cy + 80);

    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = '#bae6fd';
    ctx.fillText(
      `Parries: ${state.parries}   •   KOs: ${state.kos}   •   Orbs: ${state.orbsCollected}`,
      width * 0.5,
      cy + 112
    );

    // Family Crown Standings bar
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('FAMILY CROWN STANDINGS', width * 0.5, cy + 148);

    const standings = CONFIG.nameplates
      .map((f) => ({ name: f.name, color: f.color, wins: state.records.wins[f.id] || 0 }))
      .sort((a, b) => b.wins - a.wins);

    const colW = (cardW - 36) / standings.length;
    for (let i = 0; i < standings.length; i++) {
      const s = standings[i];
      const sx = cx + 18 + colW * (i + 0.5);
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillStyle = s.color;
      ctx.fillText(s.name, sx, cy + 174);
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`👑 ${s.wins}`, sx, cy + 196);
    }
  } else {
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Classic Sandbox Round Complete!', width * 0.5, cy + 92);
  }

  // Action buttons
  const btnW = 175;
  const btnH = 42;
  const btnY = cy + cardH - 60;
  state.ui.rematchBtn = { x: width * 0.5 - btnW - 8, y: btnY, w: btnW, h: btnH };
  state.ui.fighterBtn = { x: width * 0.5 + 8, y: btnY, w: btnW, h: btnH };

  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.roundRect(state.ui.rematchBtn.x, state.ui.rematchBtn.y, btnW, btnH, 12);
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('REMATCH (ENTER)', state.ui.rematchBtn.x + btnW * 0.5, btnY + btnH * 0.5);

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(state.ui.fighterBtn.x, state.ui.fighterBtn.y, btnW, btnH, 12);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('SWITCH FIGHTER', state.ui.fighterBtn.x + btnW * 0.5, btnY + btnH * 0.5);

  ctx.restore();
}
