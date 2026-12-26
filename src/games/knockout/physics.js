import Matter from 'matter-js';
import { CONFIG } from '../../shared/config.js';

/**
 * Compute the enclosed box rectangle for a given viewport size.
 */
export function computeBox(width, height) {
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = CONFIG.box;
  const x = paddingLeft;
  const y = paddingTop;
  const boxW = Math.max(160, width - paddingLeft - paddingRight);
  const boxH = Math.max(140, height - paddingTop - paddingBottom);
  return {
    x,
    y,
    width: boxW,
    height: boxH,
    left: x,
    right: x + boxW,
    top: y,
    bottom: y + boxH,
    cx: x + boxW * 0.5,
    cy: y + boxH * 0.5,
  };
}

/**
 * Create the 4 solid static wall bodies enclosing the box.
 */
function createWalls(box) {
  const t = CONFIG.box.wallThickness;
  const halfT = t * 0.5;
  const spanW = box.width + t * 2;
  const spanH = box.height + t * 2;

  const opts = {
    isStatic: true,
    restitution: 1,
    friction: 0,
    frictionStatic: 0,
    slop: 0,
  };

  return {
    top: Matter.Bodies.rectangle(box.cx, box.top - halfT, spanW, t, { ...opts, label: 'wall-top' }),
    bottom: Matter.Bodies.rectangle(box.cx, box.bottom + halfT, spanW, t, { ...opts, label: 'wall-bottom' }),
    left: Matter.Bodies.rectangle(box.left - halfT, box.cy, t, spanH, { ...opts, label: 'wall-left' }),
    right: Matter.Bodies.rectangle(box.right + halfT, box.cy, t, spanH, { ...opts, label: 'wall-right' }),
  };
}

/**
 * Create and configure the Matter.js physics world.
 */
export function createPhysics(box, onCollision) {
  const engine = Matter.Engine.create({
    gravity: {
      x: CONFIG.physics.gravityX,
      y: CONFIG.physics.gravityY,
      scale: 0.001,
    },
    positionIterations: CONFIG.physics.positionIterations,
    velocityIterations: CONFIG.physics.velocityIterations,
    enableSleeping: false,
  });

  const walls = createWalls(box);
  Matter.Composite.add(engine.world, Object.values(walls));

  Matter.Events.on(engine, 'collisionStart', (event) => {
    for (let i = 0; i < event.pairs.length; i++) {
      const pair = event.pairs[i];
      const a = pair.bodyA;
      const b = pair.bodyB;

      const entityA = a.plugin?.entity;
      const entityB = b.plugin?.entity;

      const isWallA = a.label.startsWith('wall-');
      const isWallB = b.label.startsWith('wall-');

      if ((entityA && isWallB) || (entityB && isWallA)) {
        const entity = entityA || entityB;
        const wall = isWallA ? a : b;
        const side = wall.label.slice(5); // 'top' | 'bottom' | 'left' | 'right'
        const pos = entity.body.position;
        const r = entity.radius;

        let contactX = pos.x;
        let contactY = pos.y;
        if (side === 'left') contactX = box.left;
        else if (side === 'right') contactX = box.right;
        else if (side === 'top') contactY = box.top;
        else if (side === 'bottom') contactY = box.bottom;

        // Clamp contact within wall span
        contactX = Math.max(box.left, Math.min(box.right, contactX));
        contactY = Math.max(box.top, Math.min(box.bottom, contactY));

        const tickScale = CONFIG.physics.fixedDt / 1000;
        const speedPxPerSec =
          Math.hypot(entity.body.velocity.x, entity.body.velocity.y) / tickScale || entity.targetSpeed;

        // Also guard against rare zero-velocity/purely-stuck axis cases
        if (side === 'left' || side === 'right') {
          entity.lastImpactAngle = 0;
        } else {
          entity.lastImpactAngle = Math.PI * 0.5;
        }

        if (r > 0 && onCollision) {
          onCollision({
            entity,
            side,
            x: contactX,
            y: contactY,
            speed: speedPxPerSec,
          });
        }
      }
    }
  });

  return {
    engine,
    world: engine.world,
    walls,
    box,
  };
}

/**
 * Rebuild the 4 walls when the viewport / box resizes, keeping entities safely inside.
 */
export function resizePhysics(physics, newBox, entities) {
  const oldBox = physics.box;
  physics.box = newBox;

  // Replace wall bodies cleanly
  Matter.Composite.remove(physics.world, Object.values(physics.walls));
  physics.walls = createWalls(newBox);
  Matter.Composite.add(physics.world, Object.values(physics.walls));

  // Keep existing entities proportionally inside the resized box
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    const body = entity.body;
    const relX = oldBox.width > 0 ? (body.position.x - oldBox.left) / oldBox.width : 0.5;
    const relY = oldBox.height > 0 ? (body.position.y - oldBox.top) / oldBox.height : 0.5;

    let nx = newBox.left + relX * newBox.width;
    let ny = newBox.top + relY * newBox.height;

    nx = Math.max(newBox.left + entity.radius + 1, Math.min(newBox.right - entity.radius - 1, nx));
    ny = Math.max(newBox.top + entity.radius + 1, Math.min(newBox.bottom - entity.radius - 1, ny));

    Matter.Body.setPosition(body, { x: nx, y: ny });
    // Clear stale trail points so resizing doesn't draw a jump line
    if (entity.trail) entity.trail.length = 0;
  }
}

/**
 * Step the physics engine by one fixed timestep and enforce elastic speed rules.
 */
export function stepPhysics(physics, entities) {
  const dtMs = CONFIG.physics.fixedDt;
  const tickScale = dtMs / 1000;
  const box = physics.box;

  // Sync gravity from central CONFIG (makes live gravity changes instant)
  physics.engine.gravity.x = CONFIG.physics.gravityX;
  physics.engine.gravity.y = CONFIG.physics.gravityY;

  Matter.Engine.update(physics.engine, dtMs);

  const isZeroGravity = CONFIG.physics.gravityX === 0 && CONFIG.physics.gravityY === 0;

  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    if (entity.type !== 'ball' || entity.isGrabbed) continue;

    const body = entity.body;
    let vx = body.velocity.x;
    let vy = body.velocity.y;
    const speed = Math.hypot(vx, vy);

    // Maintain exact speed in zero-gravity elastic mode so it never loses energy
    if (CONFIG.physics.maintainSpeed && isZeroGravity && entity.targetSpeed > 0) {
      const targetTickSpeed = entity.targetSpeed * tickScale;
      if (speed > 0.0001) {
        const scale = targetTickSpeed / speed;
        vx *= scale;
        vy *= scale;
        Matter.Body.setVelocity(body, { x: vx, y: vy });
      }
    }

    // Safety containment clamp so nothing ever escapes the 4 walls
    const minX = box.left + entity.radius;
    const maxX = box.right - entity.radius;
    const minY = box.top + entity.radius;
    const maxY = box.bottom - entity.radius;
    let px = body.position.x;
    let py = body.position.y;
    let clamped = false;

    if (px < minX) {
      px = minX;
      if (vx < 0) vx = -vx;
      clamped = true;
    } else if (px > maxX) {
      px = maxX;
      if (vx > 0) vx = -vx;
      clamped = true;
    }
    if (py < minY) {
      py = minY;
      if (vy < 0) vy = -vy;
      clamped = true;
    } else if (py > maxY) {
      py = maxY;
      if (vy > 0) vy = -vy;
      clamped = true;
    }

    if (clamped) {
      Matter.Body.setPosition(body, { x: px, y: py });
      Matter.Body.setVelocity(body, { x: vx, y: vy });
    }
  }
}

export function addEntityBody(physics, entity) {
  Matter.Composite.add(physics.world, entity.body);
}

export function removeEntityBody(physics, entity) {
  Matter.Composite.remove(physics.world, entity.body);
}
