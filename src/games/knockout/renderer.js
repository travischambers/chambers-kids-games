import { CONFIG } from '../../shared/config.js';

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

  // 4. Impact pulse rings, particle bursts, and explosion pop texts
  drawPulses(ctx, effects);
  drawParticles(ctx, effects);

  // 5. Player nameplates scattered inside the grid
  drawNameplates(ctx, state.box, state.nameplates, state.winner, state.controlledId, nowSec);

  // 6. Entities (pink ball + any future entities)
  for (let i = 0; i < entities.length; i++) {
    drawEntity(ctx, entities[i]);
  }

  // 6b. Giant comic pop texts on explosion
  drawPopTexts(ctx, effects);

  // 7. Subtle winner banner when only one name remains
  if (state.winner) {
    drawWinnerBanner(ctx, state.box, state.winner, nowSec);
  }

  ctx.restore();

  // 6. Softly illuminated four walls & corner precision marks
  drawWalls(ctx, box, effects);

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

function drawNameplates(ctx, box, nameplates, winner, controlledId, nowSec) {
  if (!nameplates || nameplates.length === 0) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < nameplates.length; i++) {
    const np = nameplates[i];
    if (np.out) continue; // Blown up!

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
      // Crisp subtle outer ring showing which name box you're controlling
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 15);
      ctx.stroke();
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

function drawWalls(ctx, box, effects) {
  ctx.save();

  // Soft outer glow around the 4 solid walls
  ctx.shadowColor = CONFIG.colors.wallGlow;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = CONFIG.colors.wallCore;
  ctx.lineWidth = 2;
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
