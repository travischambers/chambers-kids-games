export const meta = {
  id: 'boxing-arena',
  name: 'Ninja Boxing',
  icon: '🥷',
  blurb: 'Two-player ninja boxing ring with puffy gloves, flowing headbands, and bouncy ropes!',
  accent: '#ef4444',
  authors: ['Rocky', 'Archie'],
  category: 'battles',
  order: 19,
};

const MAX_PARTICLES = 90;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playSound(audio, type) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    if (type === 'punch') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else if (type === 'swing') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else {
      // Boxing ring bell!
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.45);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    }
    osc.connect(gain);
    gain.connect(audio.compressor);
    osc.start(now);
    osc.stop(now + 0.5);
  } catch {
    // Ignore audio glitches
  }
}

function refSpeak(audio, text) {
  if (audio?.isMuted?.() || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.08;
    u.pitch = 1.05;
    u.volume = 0.85;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech synthesis errors
  }
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  const keys = new Set();
  let particles = [];
  let popTexts = [];
  let thrownSwords = [];
  const dummies = [
    { offset: 95, tilt: 0, tiltVel: 0, hitFlash: 0 },
    { offset: -95, tilt: 0, tiltVel: 0, hitFlash: 0 },
  ];
  let shake = 0;
  let time = 0;
  let koTimer = 0;
  let koBanner = '';
  let botEnabled = false;
  const TOTAL_ROUNDS = 3;
  const ROUND_LEN = 90;
  let roundNum = 1;
  let roundTime = ROUND_LEN;
  let matchPoints = [0, 0];

  function ringBounds() {
    const pad = Math.max(55, width * 0.1);
    return {
      left: pad,
      right: width - pad,
      floor: height - 95,
    };
  }

  function makeBoxer(id, label, color, gloveColor, dir) {
    const rb = ringBounds();
    return {
      id,
      label,
      color,
      gloveColor,
      x: id === 1 ? width * 0.35 : width * 0.65,
      y: rb.floor,
      vx: 0,
      vy: 0,
      dir,
      hp: 100,
      maxHp: 100,
      punchTimer: 0,
      punchCd: 0,
      kickTimer: 0,
      kickCd: 0,
      hurtTimer: 0,
      wins: 0,
      onGround: true,
      hitDealt: false,
      kickHitDealt: false,
    };
  }

  const boxers = [
    makeBoxer(1, 'P1 BLUE', '#3b82f6', '#facc15', 1),
    makeBoxer(2, 'P2 RED', '#ef4444', '#ffffff', -1),
  ];

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(90, 320);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: rand(5, 11),
        color,
        life: 0,
        maxLife: rand(0.3, 0.65),
      });
    }
  }

  function spawnText(x, y, text, color) {
    popTexts.push({ x, y, text, color, life: 0, maxLife: 0.75 });
  }

  function finishRound(winnerIdx, reason) {
    if (winnerIdx === 0) {
      matchPoints[0] += 10;
      matchPoints[1] += reason === 'K.O.' ? 8 : 9;
    } else if (winnerIdx === 1) {
      matchPoints[1] += 10;
      matchPoints[0] += reason === 'K.O.' ? 8 : 9;
    } else {
      matchPoints[0] += 10;
      matchPoints[1] += 10;
    }

    if (roundNum >= TOTAL_ROUNDS) {
      const champ =
        matchPoints[0] > matchPoints[1]
          ? 'P1 BLUE CHAMPION!'
          : matchPoints[1] > matchPoints[0]
          ? 'P2 RED CHAMPION!'
          : 'DRAW MATCH!';
      koBanner = `🏆 ${champ} (${matchPoints[0]}-${matchPoints[1]})`;
      if (matchPoints[0] > matchPoints[1]) boxers[0].wins += 1;
      else if (matchPoints[1] > matchPoints[0]) boxers[1].wins += 1;
      roundNum = 1;
      matchPoints = [0, 0];
    } else {
      const rLabel =
        winnerIdx === 0 ? 'P1' : winnerIdx === 1 ? 'P2' : 'TIE';
      koBanner = `ROUND ${roundNum} ${reason}: ${rLabel} (${matchPoints[0]}-${matchPoints[1]})`;
      roundNum += 1;
    }
    koTimer = 3.0;
    playSound(audio, 'bell');
    refSpeak(audio, reason === 'K.O.' ? 'Knockout!' : reason === 'FORFEIT' ? 'Match over! Forfeit!' : 'Round over!');
  }

  function startRound() {
    const rb = ringBounds();
    particles = [];
    popTexts = [];
    thrownSwords = [];
    koTimer = 0;
    koBanner = '';
    roundTime = ROUND_LEN;
    boxers[0].x = width * 0.35;
    boxers[1].x = width * 0.65;
    for (const b of boxers) {
      b.y = rb.floor;
      b.vx = 0;
      b.vy = 0;
      b.hp = b.maxHp;
      b.punchTimer = 0;
      b.punchCd = 0;
      b.kickTimer = 0;
      b.kickCd = 0;
      b.hurtTimer = 0;
      b.onGround = true;
      b.hitDealt = false;
      b.kickHitDealt = false;
    }
    playSound(audio, 'bell');
    refSpeak(audio, `Round ${roundNum}. Go! Fight!`);
  }

  function reset() {
    boxers[0].wins = 0;
    boxers[1].wins = 0;
    roundNum = 1;
    matchPoints = [0, 0];
    startRound();
  }

  function throwPunch(b) {
    if (koTimer > 0 || b.punchCd > 0) return;
    audio?.unlock?.();
    b.punchTimer = 0.24;
    b.punchCd = 0.3;
    b.hitDealt = false;
    playSound(audio, 'swing');
  }

  function throwKick(b) {
    if (koTimer > 0 || b.kickCd > 0) return;
    audio?.unlock?.();
    b.kickTimer = 0.28;
    b.kickCd = 0.42;
    b.kickHitDealt = false;
    b.vx += b.dir * 220;
    playSound(audio, 'swing');
  }

  function throwSword(b) {
    if (koTimer > 0 || (b.swordCd || 0) > 0) return;
    audio?.unlock?.();
    b.swordCd = 0.65;
    thrownSwords.push({
      owner: b.id,
      x: b.x + b.dir * 38,
      y: b.y - 54,
      vx: b.dir * 720,
      angle: 0,
      color: b.color,
      dir: b.dir,
    });
    playSound(audio, 'swing');
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    const wasDown = keys.has(k);
    keys.add(k);
    if (!wasDown) {
      if (k === 'w' && boxers[0].onGround && koTimer <= 0) {
        boxers[0].vy = -560;
        boxers[0].onGround = false;
      }
      if (k === 'arrowup' && boxers[1].onGround && koTimer <= 0) {
        boxers[1].vy = -560;
        boxers[1].onGround = false;
      }
      if (k === 's' || k === 'f') throwPunch(boxers[0]);
      if (k === 'e' || k === ' ') throwKick(boxers[0]);
      if (k === 'q') throwSword(boxers[0]);
      if (k === 'arrowdown' || k === 'enter') throwPunch(boxers[1]);
      if (k === '/' || k === '.' || k === 'shift') throwKick(boxers[1]);
      if (k === 'm' || k === '\\') throwSword(boxers[1]);
      if (k === 'b') {
        botEnabled = !botEnabled;
        spawnText(boxers[1].x, boxers[1].y - 110, botEnabled ? '🤖 AI ON!' : 'P2 HUMAN!', '#fef08a');
      }
      // Give up / throw in the towel!
      if (k === 'g' && koTimer <= 0) {
        spawnText(boxers[0].x, boxers[0].y - 110, '🏳️ I GIVE UP!', '#ffffff');
        finishRound(1, 'FORFEIT');
      }
      if (k === '0' && koTimer <= 0) {
        spawnText(boxers[1].x, boxers[1].y - 110, '🏳️ I GIVE UP!', '#ffffff');
        finishRound(0, 'FORFEIT');
      }
      if (k === 'r') reset();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });

  startRound();

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;
    shake = Math.max(0, shake - step * 35);

    if (koTimer > 0) {
      koTimer -= step;
      if (koTimer <= 0) startRound();
    } else {
      roundTime = Math.max(0, roundTime - step);
      if (roundTime <= 0) {
        const w =
          boxers[0].hp > boxers[1].hp
            ? 0
            : boxers[1].hp > boxers[0].hp
            ? 1
            : -1;
        finishRound(w, 'DECISION');
      }
    }

    const rb = ringBounds();

    // Auto-face each other
    if (boxers[0].x < boxers[1].x) {
      boxers[0].dir = 1;
      boxers[1].dir = -1;
    } else {
      boxers[0].dir = -1;
      boxers[1].dir = 1;
    }

    for (const b of boxers) {
      b.punchTimer = Math.max(0, b.punchTimer - step);
      b.punchCd = Math.max(0, b.punchCd - step);
      b.kickTimer = Math.max(0, b.kickTimer - step);
      b.kickCd = Math.max(0, b.kickCd - step);
      b.swordCd = Math.max(0, (b.swordCd || 0) - step);
      b.hurtTimer = Math.max(0, b.hurtTimer - step);

      if (koTimer <= 0) {
        let mx = 0;
        if (b.id === 1) {
          if (keys.has('a')) mx -= 1;
          if (keys.has('d')) mx += 1;
        } else if (botEnabled) {
          // Smart fun AI Ninja Bot!
          const dist = boxers[0].x - b.x;
          if (Math.abs(dist) > 85) mx = dist > 0 ? 0.85 : -0.85;
          if (Math.abs(dist) < 120 && Math.random() < step * 2.2) throwPunch(b);
          if (Math.abs(dist) < 145 && Math.random() < step * 1.4) throwKick(b);
          if (Math.abs(dist) > 220 && Math.random() < step * 1.1) throwSword(b);
          if (b.onGround && Math.random() < step * 0.7) {
            b.vy = -540;
            b.onGround = false;
          }
        } else {
          if (keys.has('arrowleft')) mx -= 1;
          if (keys.has('arrowright')) mx += 1;
        }
        b.vx += (mx * 340 - b.vx) * Math.min(1, step * 12);
      } else {
        b.vx *= Math.pow(0.15, step);
      }

      b.vy += 1400 * step;
      b.x += b.vx * step;
      b.y += b.vy * step;

      if (b.y >= rb.floor) {
        b.y = rb.floor;
        b.vy = 0;
        b.onGround = true;
      }

      // Super springboard launch off the bouncy ring ropes!
      if (b.x < rb.left + 28) {
        b.x = rb.left + 28;
        b.vx = Math.max(660, Math.abs(b.vx) * 1.15);
        b.vy = -440;
        b.onGround = false;
        shake = 6;
        spawnBurst(rb.left + 14, b.y - 45, '#38bdf8', 10);
        playSound(audio, 'swing');
      } else if (b.x > rb.right - 28) {
        b.x = rb.right - 28;
        b.vx = -Math.max(660, Math.abs(b.vx) * 1.15);
        b.vy = -440;
        b.onGround = false;
        shake = 6;
        spawnBurst(rb.right - 14, b.y - 45, '#ef4444', 10);
        playSound(audio, 'swing');
      }
    }

    // Punch & Kick hit detection with HUGE knockback!
    if (koTimer <= 0) {
      for (let i = 0; i < 2; i++) {
        const atk = boxers[i];
        const def = boxers[1 - i];

        // Punch! (Hits everywhere from point-blank 0px to full reach 125px!)
        if (atk.punchTimer > 0.04 && !atk.hitDealt) {
          const dx = (def.x - atk.x) * atk.dir;
          const dy = Math.abs(def.y - atk.y);
          const gloveX = atk.x + atk.dir * 72;
          const gloveY = atk.y - 54;
          if (dx >= -25 && dx <= 125 && dy < 95) {
            atk.hitDealt = true;
            def.hp = Math.max(0, def.hp - 15);
            def.hurtTimer = 0.28;
            def.vx = atk.dir * 580;
            def.vy = -260;
            def.onGround = false;
            shake = 12;
            spawnBurst((gloveX + def.x) / 2, gloveY, '#facc15', 16);
            const words = ['POW!', 'BONK!', 'BOOM!', 'BOP!', 'WHAM!'];
            spawnText(def.x, def.y - 98, words[Math.floor(Math.random() * words.length)], '#facc15');
            playSound(audio, 'punch');

            if (def.hp <= 0) {
              shake = 16;
              spawnBurst(def.x, def.y - 50, '#fef08a', 26);
              finishRound(i, 'K.O.');
            }
          }
        }

        // Flying Ninja Kick — HUGE launch! (Hits everywhere from point-blank 0px to 145px!)
        if (atk.kickTimer > 0.05 && !atk.kickHitDealt) {
          const dx = (def.x - atk.x) * atk.dir;
          const dy = Math.abs(def.y - atk.y);
          const footX = atk.x + atk.dir * 80;
          const footY = atk.y - 34;
          if (dx >= -25 && dx <= 145 && dy < 105) {
            atk.kickHitDealt = true;
            def.hp = Math.max(0, def.hp - 22);
            def.hurtTimer = 0.34;
            def.vx = atk.dir * 820;
            def.vy = -380;
            def.onGround = false;
            shake = 15;
            spawnBurst((footX + def.x) / 2, footY, '#fb923c', 20);
            spawnText(def.x, def.y - 108, 'HI-YAH!!', '#fb923c');
            playSound(audio, 'punch');

            if (def.hp <= 0) {
              shake = 18;
              spawnBurst(def.x, def.y - 50, '#fef08a', 28);
              finishRound(i, 'K.O.');
            }
          }
        }
      }
    }

    // Update thrown spinning katana swords!
    for (let i = thrownSwords.length - 1; i >= 0; i--) {
      const sw = thrownSwords[i];
      sw.x += sw.vx * step;
      sw.angle += sw.dir * 18 * step;
      if (sw.x < 0 || sw.x > width) {
        thrownSwords.splice(i, 1);
        continue;
      }
      if (koTimer <= 0) {
        const defIdx = sw.owner === 1 ? 1 : 0;
        const atkIdx = sw.owner === 1 ? 0 : 1;
        const def = boxers[defIdx];
        if (Math.abs(sw.x - def.x) < 34 && Math.abs(sw.y - (def.y - 54)) < 54) {
          thrownSwords.splice(i, 1);
          def.hp = Math.max(0, def.hp - 20);
          def.hurtTimer = 0.3;
          def.vx = sw.dir * 660;
          def.vy = -260;
          def.onGround = false;
          shake = 12;
          spawnBurst(sw.x, sw.y, ['#e2e8f0', sw.color, '#facc15'], 16);
          spawnText(def.x, def.y - 104, 'SLASH!!', sw.color);
          playSound(audio, 'punch');
          if (def.hp <= 0) {
            spawnBurst(def.x, def.y - 50, '#fef08a', 26);
            finishRound(atkIdx, 'K.O.');
          }
          continue;
        }
      }
      // Hit training dummies with thrown swords!
      for (const d of dummies) {
        const dx = d.offset > 0 ? rb.left + d.offset : rb.right + d.offset;
        if (Math.abs(sw.x - dx) < 28 && Math.abs(sw.y - (rb.floor - 52)) < 56) {
          thrownSwords.splice(i, 1);
          d.tiltVel += sw.dir * 9;
          d.hitFlash = 0.25;
          spawnBurst(dx, rb.floor - 52, ['#facc15', '#d97706'], 10);
          spawnText(dx, rb.floor - 98, 'THWACK!', '#facc15');
          playSound(audio, 'punch');
          break;
        }
      }
    }

    // Spring-wobble training dummies!
    for (const d of dummies) {
      d.hitFlash = Math.max(0, d.hitFlash - step);
      d.tiltVel += -d.tilt * 34 * step;
      d.tiltVel *= Math.pow(0.12, step);
      d.tilt += d.tiltVel * step;
      // Also wobble when punched/kicked!
      const dx = d.offset > 0 ? rb.left + d.offset : rb.right + d.offset;
      for (const b of boxers) {
        if ((b.punchTimer > 0.14 || b.kickTimer > 0.18) && Math.abs(b.x - dx) < 95 && d.hitFlash <= 0) {
          d.tiltVel += b.dir * 8;
          d.hitFlash = 0.22;
          spawnBurst(dx, rb.floor - 52, ['#facc15', '#d97706'], 8);
          spawnText(dx, rb.floor - 96, 'SMACK!', '#facc15');
          playSound(audio, 'punch');
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += step;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * step;
      pt.y += pt.vy * step;
      pt.vy += 450 * step;
    }
    for (let i = popTexts.length - 1; i >= 0; i--) {
      const t = popTexts[i];
      t.life += step;
      t.y -= 55 * step;
      if (t.life >= t.maxLife) popTexts.splice(i, 1);
    }
  }

  function drawBoxer(c, b) {
    c.save();
    c.translate(b.x, b.y);
    c.scale(b.dir, 1);
    if (b.hurtTimer > 0) c.translate(-6, 0);

    // Ninja Legs (with big flying kick extension!)
    c.fillStyle = '#1e293b';
    c.fillRect(-16, -24, 12, 24);
    if (b.kickTimer > 0) {
      c.save();
      c.translate(8, -28);
      c.rotate(-0.22);
      c.fillStyle = '#1e293b';
      c.strokeStyle = '#fef08a';
      c.lineWidth = 2;
      c.fillRect(0, -6, 62, 13);
      c.strokeRect(0, -6, 62, 13);
      c.fillStyle = b.color;
      c.fillRect(50, -7, 14, 15);
      c.restore();
    } else {
      c.fillRect(4, -24, 12, 24);
    }

    // Shorts
    c.fillStyle = b.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    c.fillRect(-20, -40, 40, 20);
    c.strokeRect(-20, -40, 40, 20);

    // Ninja Torso & Belt
    c.fillStyle = b.hurtTimer > 0 ? '#fef08a' : '#0f172a';
    c.beginPath();
    c.roundRect(-22, -76, 44, 40, 12);
    c.fill();
    c.stroke();
    c.fillStyle = b.color;
    c.fillRect(-22, -46, 44, 8);

    // Masked Ninja Head
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.arc(0, -96, 20, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Flowing Headband & Tails!
    c.fillStyle = b.color;
    c.fillRect(-20, -108, 40, 9);
    const wave = Math.sin(time * 12 + b.id) * 6;
    c.beginPath();
    c.moveTo(-20, -105);
    c.quadraticCurveTo(-40, -100 + wave, -54, -92 - wave);
    c.lineTo(-48, -84 - wave);
    c.quadraticCurveTo(-34, -94 + wave, -20, -98);
    c.closePath();
    c.fill();

    // Ninja Eye Slit & Determined Eyes
    c.fillStyle = '#fde68a';
    c.beginPath();
    c.roundRect(-6, -99, 24, 10, 4);
    c.fill();
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.arc(9, -94, 3, 0, Math.PI * 2);
    c.fill();

    // Ninja Katana! (On back when idle, slashes forward on punch/kick!)
    if (b.punchTimer > 0 || b.kickTimer > 0) {
      c.save();
      c.translate(18, -56);
      c.rotate(b.kickTimer > 0 ? -0.45 : -0.1);
      c.fillStyle = '#e2e8f0';
      c.strokeStyle = '#38bdf8';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -3);
      c.lineTo(58, -5);
      c.lineTo(66, 0);
      c.lineTo(58, 3);
      c.lineTo(0, 3);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#facc15';
      c.fillRect(-3, -7, 5, 14);
      c.restore();
    } else {
      c.save();
      c.translate(-8, -58);
      c.rotate(-0.68);
      c.fillStyle = '#cbd5e1';
      c.fillRect(-4, -36, 5, 42);
      c.fillStyle = '#facc15';
      c.fillRect(-7, 2, 11, 4);
      c.restore();
    }

    // Giant puffy boxing gloves!
    const punchExt = b.punchTimer > 0 ? 48 : 0;
    c.fillStyle = b.gloveColor;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    // Back glove
    c.beginPath();
    c.arc(14, -58, 13, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Punching glove!
    c.beginPath();
    c.arc(24 + punchExt, -54, 17, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.restore();

    // Dizzy stars when K.O.'d!
    if (b.hp <= 0) {
      c.save();
      c.font = '22px sans-serif';
      c.textAlign = 'center';
      c.fillText('⭐', b.x + Math.cos(time * 8) * 24, b.y - 128);
      c.fillText('⭐', b.x + Math.cos(time * 8 + Math.PI) * 24, b.y - 128);
      c.restore();
    }
  }

  function render(c) {
    c.save();
    // Arena dark stadium background
    const bg = c.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.6, '#1e1b4b');
    bg.addColorStop(1, '#312e81');
    c.fillStyle = bg;
    c.fillRect(0, 0, width, height);

    if (shake > 0.2) c.translate(rand(-shake, shake), rand(-shake, shake));

    // Spotlight beams
    c.fillStyle = 'rgba(254, 240, 138, 0.08)';
    c.beginPath();
    c.moveTo(width * 0.2, 0);
    c.lineTo(width * 0.05, height);
    c.lineTo(width * 0.45, height);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(width * 0.8, 0);
    c.lineTo(width * 0.55, height);
    c.lineTo(width * 0.95, height);
    c.closePath();
    c.fill();

    // Cheering crowd silhouettes
    for (let i = 0; i < 24; i++) {
      const cx = (i + 0.5) * (width / 24);
      const bob = Math.abs(Math.sin(time * 5 + i)) * 6;
      c.fillStyle = i % 3 === 0 ? '#334155' : '#1e293b';
      c.beginPath();
      c.arc(cx, height - 150 - bob, 14, 0, Math.PI * 2);
      c.fill();
    }

    const rb = ringBounds();

    // Ring posts & ropes
    c.fillStyle = '#64748b';
    c.fillRect(rb.left - 8, rb.floor - 135, 16, 135);
    c.fillRect(rb.right - 8, rb.floor - 135, 16, 135);
    const ropeColors = ['#ef4444', '#ffffff', '#3b82f6'];
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = ropeColors[i];
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(rb.left, rb.floor - 110 + i * 32);
      c.lineTo(rb.right, rb.floor - 110 + i * 32);
      c.stroke();
    }

    // Ring canvas mat
    c.fillStyle = '#e2e8f0';
    c.fillRect(rb.left - 16, rb.floor, rb.right - rb.left + 32, 22);
    c.fillStyle = '#334155';
    c.fillRect(rb.left - 16, rb.floor + 22, rb.right - rb.left + 32, height - rb.floor);

    // Talking Ring Referee with speech bubble!
    const refX = width / 2;
    const refY = rb.floor - 44;
    c.save();
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#0f172a';
    c.lineWidth = 2;
    c.fillRect(refX - 10, refY, 20, 26);
    c.strokeRect(refX - 10, refY, 20, 26);
    c.fillStyle = '#0f172a';
    c.fillRect(refX - 6, refY, 4, 26);
    c.fillRect(refX + 2, refY, 4, 26);
    c.fillStyle = '#fde68a';
    c.beginPath();
    c.arc(refX, refY - 12, 10, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Speech bubble!
    const refMsg = koTimer > 0 ? 'ROUND OVER!' : roundTime > ROUND_LEN - 2.2 ? 'GO!! FIGHT!!' : 'NICE HIT!';
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(refX - 52, refY - 48, 104, 22, 10);
    c.fill();
    c.stroke();
    c.fillStyle = '#0f172a';
    c.font = '900 11px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(refMsg, refX, refY - 37);
    c.restore();

    // Wooden Ninja Training Dummies!
    for (const d of dummies) {
      const dx = d.offset > 0 ? rb.left + d.offset : rb.right + d.offset;
      c.save();
      c.translate(dx, rb.floor);
      c.rotate(d.tilt);
      // Stand & body
      c.fillStyle = '#475569';
      c.fillRect(-16, -8, 32, 8);
      c.fillStyle = d.hitFlash > 0 ? '#fef08a' : '#b45309';
      c.strokeStyle = '#451a03';
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(-12, -78, 24, 70, 8);
      c.fill();
      c.stroke();
      // Target stripes & head
      c.fillStyle = '#ef4444';
      c.fillRect(-12, -52, 24, 8);
      c.fillStyle = '#d97706';
      c.beginPath();
      c.arc(0, -90, 14, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Side peg arms
      c.fillStyle = '#78350f';
      c.fillRect(-26, -60, 52, 7);
      c.restore();
    }

    // Draw boxers
    for (const b of boxers) drawBoxer(c, b);

    // Draw thrown spinning katana swords!
    for (const sw of thrownSwords) {
      c.save();
      c.translate(sw.x, sw.y);
      c.rotate(sw.angle);
      c.fillStyle = '#e2e8f0';
      c.strokeStyle = sw.color;
      c.lineWidth = 2.5;
      c.fillRect(-30, -3, 60, 6);
      c.strokeRect(-30, -3, 60, 6);
      c.fillStyle = '#facc15';
      c.fillRect(-6, -8, 6, 16);
      c.restore();
    }

    // Particles
    for (const pt of particles) {
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // POW! / BONK! pop texts
    for (const t of popTexts) {
      const a = 1 - t.life / t.maxLife;
      c.save();
      c.globalAlpha = Math.max(0, a);
      c.font = '900 32px system-ui, sans-serif';
      c.textAlign = 'center';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 6;
      c.strokeText(t.text, t.x, t.y);
      c.fillStyle = t.color;
      c.fillText(t.text, t.x, t.y);
      c.restore();
    }

    // Top HP bars!
    const barW = Math.min(280, width * 0.34);
    // P1 bar
    c.fillStyle = 'rgba(15,23,42,0.8)';
    c.fillRect(24, 18, barW + 8, 28);
    c.fillStyle = '#3b82f6';
    c.fillRect(28, 22, barW * (boxers[0].hp / boxers[0].maxHp), 20);
    c.fillStyle = '#ffffff';
    c.font = 'bold 14px system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText(`P1: A/D • W • S=Punch • E=Kick • Q=Sword  🏆${boxers[0].wins}`, 28, 62);

    // P2 bar
    c.fillStyle = 'rgba(15,23,42,0.8)';
    c.fillRect(width - barW - 32, 18, barW + 8, 28);
    c.fillStyle = '#ef4444';
    const p2w = barW * (boxers[1].hp / boxers[1].maxHp);
    c.fillRect(width - 28 - p2w, 22, p2w, 20);
    c.fillStyle = '#ffffff';
    c.textAlign = 'right';
    c.fillText(`🏆${boxers[1].wins}  P2: ←/→ • ↑ • ↓=Punch • /=Kick • M=Sword`, width - 28, 62);

    // Center Round Timer & 10-Point Scorecard!
    const mins = Math.floor(roundTime / 60);
    const secs = Math.floor(roundTime % 60).toString().padStart(2, '0');
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.88)';
    c.strokeStyle = '#fef08a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.roundRect(width / 2 - 76, 12, 152, 56, 14);
    c.fill();
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#fef08a';
    c.font = '900 13px system-ui, sans-serif';
    c.fillText(`ROUND ${roundNum} / ${TOTAL_ROUNDS}`, width / 2, 28);
    c.fillStyle = '#ffffff';
    c.font = '900 22px system-ui, sans-serif';
    c.fillText(`${mins}:${secs}`, width / 2, 50);
    c.fillStyle = '#94a3b8';
    c.font = 'bold 11px system-ui, sans-serif';
    c.fillText(`PTS  ${matchPoints[0]} - ${matchPoints[1]}`, width / 2, 63);
    c.restore();

    // K.O. banner!
    if (koTimer > 0) {
      c.save();
      c.font = '900 46px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 8;
      c.strokeText(koBanner, width / 2, height * 0.34);
      c.fillStyle = '#facc15';
      c.fillText(koBanner, width / 2, height * 0.34);
      c.restore();
    }

    c.restore();
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
