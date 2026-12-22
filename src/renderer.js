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

  // 4. Impact pulse rings (clipped cleanly inside the chamber)
  drawPulses(ctx, effects);

  // 5. Entities (red ball + any future entities)
  for (let i = 0; i < entities.length; i++) {
    drawEntity(ctx, entities[i]);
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
    ctx.strokeStyle = `rgba(255, 72, 86, ${(strength * 0.34).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, baseRadius * 1.15 * strength);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawPulses(ctx, effects) {
  for (let i = 0; i < effects.pulses.length; i++) {
    const p = effects.pulses[i];
    const t = p.age / p.duration;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const radius = 8 + p.maxRadius * easeOut;
    const alpha = (1 - t) * (1 - t) * 0.58 * Math.min(1.2, p.intensity);

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 118, 128, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 3.2 * (1 - t));
    ctx.stroke();

    // Soft inner glow flash right at the contact point
    if (t < 0.45) {
      const coreAlpha = (1 - t / 0.45) * 0.35 * Math.min(1.2, p.intensity);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34);
      glow.addColorStop(0, `rgba(255, 165, 170, ${coreAlpha.toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 90, 100, 0)');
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

  // Subtle ambient red glow behind the ball
  const glowRadius = r * (entity.isGrabbed ? 2.6 : 2.25);
  const ambient = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, glowRadius);
  ambient.addColorStop(0, entity.isGrabbed ? 'rgba(255, 76, 90, 0.52)' : entity.colors.glow);
  ambient.addColorStop(0.55, 'rgba(255, 42, 62, 0.12)');
  ambient.addColorStop(1, 'rgba(255, 42, 62, 0)');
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
  sphereGrad.addColorStop(0.84, '#c41428');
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
    ctx.shadowColor = 'rgba(255, 100, 114, 0.85)';
    ctx.shadowBlur = 14;

    let grad;
    if (f.side === 'top' || f.side === 'bottom') {
      const y = f.side === 'top' ? box.top : box.bottom;
      const x1 = Math.max(box.left, f.x - halfSpan);
      const x2 = Math.min(box.right, f.x + halfSpan);
      grad = ctx.createLinearGradient(x1, y, x2, y);
      grad.addColorStop(0, 'rgba(255, 130, 140, 0)');
      grad.addColorStop(0.5, `rgba(255, 185, 190, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 130, 140, 0)');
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
      grad.addColorStop(0, 'rgba(255, 130, 140, 0)');
      grad.addColorStop(0.5, `rgba(255, 185, 190, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 130, 140, 0)');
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
