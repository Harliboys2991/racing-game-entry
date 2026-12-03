// All drawing: the dusk island, circuit, cars, HUD and screens. The camera
// follows the player; title and cover shots pull back so the whole shape of
// the track reads in a single screenshot.
import { COLORS, TOTAL_LAPS, TRACK_HALF, VIEW_H, VIEW_W, clamp, formatClock, formatTime } from './config.js';
import { BOOST_PADS, FINISH, GRANDSTAND, HARBOUR, LAMPS, LIGHTHOUSE, ROCKS, SAMPLES, TREES } from './track.js';
import { speedKmh } from './world.js';

export function getButtons(mode) {
  if (mode === 'title') {
    return [
      { id: 'start', x: 92, y: 470, w: 300, h: 62, label: 'START RACE' },
      { id: 'help', x: 92, y: 546, w: 300, h: 48, label: 'HOW TO DRIVE' },
    ];
  }
  if (mode === 'pause' || mode === 'help') {
    return [{ id: 'resume', x: 490, y: 560, w: 300, h: 56, label: mode === 'help' ? 'BACK' : 'RESUME' }];
  }
  if (mode === 'finish') {
    return [{ id: 'again', x: 490, y: 596, w: 300, h: 56, label: 'RACE AGAIN' }];
  }
  return [];
}

function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = COLORS.text, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function cameraFor(race) {
  if (race.mode === 'title') return { x: 545, y: 1580, zoom: 0.72 };
  if (race.stagedZoom) return { x: race.player.x, y: race.player.y, zoom: race.stagedZoom };
  const speed = Math.hypot(race.player.vx, race.player.vy);
  return {
    x: race.player.x + race.player.vx * 0.32,
    y: race.player.y + race.player.vy * 0.32,
    zoom: 0.94 - clamp(speed / 545, 0, 1) * 0.13,
  };
}

function drawSeaAndIsland(ctx, cam, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#274b7a');
  grad.addColorStop(0.55, COLORS.sea);
  grad.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  applyCamera(ctx, cam);
  // Foam flecks on the water, drifting slowly.
  ctx.fillStyle = 'rgba(191,233,255,0.35)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 373 + Math.sin(t * 0.4 + i) * 26) % 3200) - 200;
    const y = ((i * 521) % 2300) - 170;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + (i % 5) * 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Island: sand rim, then grass.
  const island = () => {
    ctx.beginPath();
    ctx.moveTo(240, 1180);
    ctx.bezierCurveTo(180, 620, 520, 180, 1080, 110);
    ctx.bezierCurveTo(1620, 40, 2280, 150, 2560, 560);
    ctx.bezierCurveTo(2820, 940, 2720, 1500, 2240, 1720);
    ctx.bezierCurveTo(1680, 1970, 620, 1960, 360, 1620);
    ctx.bezierCurveTo(260, 1490, 255, 1340, 240, 1180);
    ctx.closePath();
  };
  island();
  ctx.fillStyle = COLORS.sand;
  ctx.fill();
  ctx.save();
  ctx.translate(1400, 1020);
  ctx.scale(0.955, 0.94);
  ctx.translate(-1400, -1020);
  island();
  const grass = ctx.createLinearGradient(0, 0, 0, 2000);
  grass.addColorStop(0, '#357f5e');
  grass.addColorStop(1, COLORS.grassDark);
  ctx.fillStyle = grass;
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function applyCamera(ctx, cam, shake = 0) {
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

function traceCentreline(ctx) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
}

function drawTrack(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Shoulder, kerbs, asphalt, edge lines, centre dashes.
  traceCentreline(ctx);
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = TRACK_HALF * 2 + 44;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK_HALF * 2 + 22;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = COLORS.kerbRed;
  ctx.lineWidth = TRACK_HALF * 2 + 22;
  ctx.setLineDash([46, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  traceCentreline(ctx);
  const asphalt = ctx.createLinearGradient(0, 200, 0, 1750);
  asphalt.addColorStop(0, '#3d4454');
  asphalt.addColorStop(1, COLORS.asphalt);
  ctx.strokeStyle = asphalt;
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(244,248,255,0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 42]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Boost pads: glowing teal chevrons on the racing line.
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(25,211,197,0.30)';
    ctx.beginPath();
    ctx.roundRect(-52, -62, 104, 124, 14);
    ctx.fill();
    ctx.strokeStyle = '#19d3c5';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 12, -38);
      ctx.lineTo(i * 30 + 14, 0);
      ctx.lineTo(i * 30 - 12, 38);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFinishLine(ctx);
}

function drawFinishLine(ctx) {
  const s = FINISH;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const rows = 3;
  const cols = 12;
  const cellW = 16;
  const cellH = (TRACK_HALF * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f7f9ff' : '#141a26';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -TRACK_HALF + c * cellH, cellW, cellH);
    }
  }
  // Gantry posts and banner over the line.
  ctx.fillStyle = '#1d2739';
  ctx.fillRect(-10, -TRACK_HALF - 34, 20, 34);
  ctx.fillRect(-10, TRACK_HALF, 20, 34);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-13, -TRACK_HALF - 40, 26, 10);
  ctx.fillRect(-13, TRACK_HALF + 30, 26, 10);
  ctx.restore();
}

function drawDecor(ctx, t) {
  // Rocks and trees.
  for (const rock of ROCKS) {
    ctx.fillStyle = '#7d8794';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y, 17 * rock.r, 12 * rock.r, rock.x % 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(rock.x - 5, rock.y - 4, 8 * rock.r, 5 * rock.r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tree of TREES) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(tree.x + 7, tree.y + 9, 25 * tree.r, 15 * tree.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tree.flip ? '#1f6b4a' : '#27875c';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, 24 * tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tree.flip ? '#2f9e6b' : '#35b57c';
    ctx.beginPath();
    ctx.arc(tree.x - 7 * tree.r, tree.y - 8 * tree.r, 15 * tree.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lamp glow.
  for (const lamp of LAMPS) {
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 52);
    glow.addColorStop(0, 'rgba(255,214,140,0.55)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe2a8';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLighthouse(ctx, t);
  drawHarbour(ctx, t);
  drawGrandstand(ctx);
}

function drawLighthouse(ctx, t) {
  const { x, y } = LIGHTHOUSE;
  // Rotating beam.
  const beam = t * 0.55;
  const grad = ctx.createRadialGradient(x, y, 10, x, y, 430);
  grad.addColorStop(0, 'rgba(255,240,190,0.34)');
  grad.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 430, beam - 0.16, beam + 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 10, y + 16, 44, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f4f1e6' : '#e23b3b';
    ctx.beginPath();
    ctx.arc(x, y, 34 - i * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d2739';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawHarbour(ctx, t) {
  const { x, y } = HARBOUR;
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.roundRect(x - 330, y - 26, 660, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#86603d';
  for (let i = 0; i < 12; i++) ctx.fillRect(x - 320 + i * 56, y - 26, 8, 42);
  const boats = [
    [-250, 64, '#ff5470'], [-90, 84, '#f4f1e6'], [80, 66, '#4da3ff'], [235, 88, '#ffd166'],
  ];
  for (const [dx, dy, color] of boats) {
    const bob = Math.sin(t * 1.3 + dx) * 4;
    ctx.save();
    ctx.translate(x + dx, y + dy + bob);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(42, 0);
    ctx.lineTo(28, 20);
    ctx.lineTo(-28, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7f9ff';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -52);
    ctx.lineTo(30, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -54);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGrandstand(ctx) {
  const g = GRANDSTAND;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.roundRect(-150, -52, 310, 116, 14);
  ctx.fill();
  ctx.fillStyle = '#274b7a';
  ctx.beginPath();
  ctx.roundRect(-160, -64, 320, 118, 14);
  ctx.fill();
  const crowd = ['#ffd166', '#ff8ad8', '#19d3c5', '#f4f8ff', '#ff5470', '#8b7bff'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowd[(row * 7 + i * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-142 + i * 11.5, -38 + row * 24, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.roundRect(-160, -84, 320, 22, 8);
  ctx.fill();
  ctx.restore();
}

function drawCar(ctx, car, t) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Headlight glow on the dusk asphalt.
  const glow = ctx.createRadialGradient(30, 0, 4, 30, 0, 120);
  glow.addColorStop(0, 'rgba(255,238,180,0.30)');
  glow.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.save();
  ctx.rotate(car.angle);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(58, 0, 86, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 34, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#11151d';
  for (const [wx, wy] of [[18, -17], [18, 17], [-19, -17], [-19, 17]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(car.steer * 0.42);
    ctx.beginPath();
    ctx.roundRect(-9, -5, 18, 10, 3);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  const bodyGrad = ctx.createLinearGradient(-30, 0, 32, 0);
  bodyGrad.addColorStop(0, car.spec.trim);
  bodyGrad.addColorStop(0.35, car.spec.color);
  bodyGrad.addColorStop(1, car.spec.color);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-31, -16, 64, 32, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,28,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe and cockpit.
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.roundRect(8, -4, 24, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#16233a';
  ctx.beginPath();
  ctx.roundRect(-14, -11, 27, 22, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  ctx.beginPath();
  ctx.roundRect(2, -9, 9, 18, 4);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = car.spec.trim;
  ctx.beginPath();
  ctx.roundRect(-36, -19, 9, 38, 3);
  ctx.fill();
  ctx.restore();

  // Name tag and player marker, upright in screen-aligned world space.
  if (!car.spec.player) {
    text(ctx, car.spec.name, car.x, car.y - 34, 15, 'rgba(244,248,255,0.92)', 'center', 800);
  } else {
    const bob = Math.sin(t * 5) * 3;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 40 + bob);
    ctx.lineTo(car.x - 11, car.y - 58 + bob);
    ctx.lineTo(car.x + 11, car.y - 58 + bob);
    ctx.closePath();
    ctx.fill();
  }
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 332;
  const y = 22;
  const w = 310;
  const h = 218;
  panel(ctx, x, y, w, h, 16);
  text(ctx, 'AURORA COAST', x + 18, y + 24, 15, COLORS.dim, 'left', 800);
  const sx = (wx) => x + 18 + (wx / 2800) * (w - 36);
  const sy = (wy) => y + 42 + (wy / 1960) * (h - 58);
  ctx.beginPath();
  SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y));
    else ctx.lineTo(sx(s.x), sy(s.y));
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(244,248,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3d4454';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Finish tick.
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(sx(FINISH.x) - 3, sy(FINISH.y) - 8, 6, 16);
  for (const car of race.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.strokeStyle = car.spec.player ? '#ffd166' : 'rgba(10,16,28,0.7)';
    ctx.lineWidth = car.spec.player ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(car.x), sy(car.y), car.spec.player ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawHud(ctx, race) {
  const p = race.player;
  panel(ctx, 22, 22, 300, 132, 16);
  text(ctx, `LAP ${p.lap} / ${TOTAL_LAPS}`, 44, 54, 34, COLORS.text, 'left', 900);
  text(ctx, `POS ${p.position} / 8`, 44, 96, 27, COLORS.gold, 'left', 900);
  text(ctx, formatClock(race.time), 206, 96, 27, COLORS.text, 'left', 800);
  text(ctx, `BEST ${formatTime(p.bestLap)}`, 44, 130, 16, COLORS.dim, 'left', 700);
  if (p.lastLap !== null) text(ctx, `LAST ${formatTime(p.lastLap)}`, 176, 130, 16, COLORS.dim, 'left', 700);

  drawMinimap(ctx, race);

  // Speedometer, bottom right.
  panel(ctx, VIEW_W - 292, VIEW_H - 150, 270, 128, 16);
  text(ctx, String(speedKmh(p)), VIEW_W - 150, VIEW_H - 96, 58, COLORS.text, 'right', 900);
  text(ctx, 'km/h', VIEW_W - 132, VIEW_H - 84, 20, COLORS.dim, 'left', 800);
  const ratio = clamp(speedKmh(p) / 205, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 268, VIEW_H - 58, 222, 12, 6);
  ctx.fill();
  ctx.fillStyle = p.boostTimer > 0 ? COLORS.teal : COLORS.gold;
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 268, VIEW_H - 58, 222 * ratio, 12, 6);
  ctx.fill();
  if (p.boostTimer > 0) text(ctx, 'BOOST', VIEW_W - 268, VIEW_H - 134, 15, COLORS.teal, 'left', 900);

  panel(ctx, 22, VIEW_H - 64, 430, 44, 12);
  text(ctx, 'WASD / arrows drive · SPACE drift · P pause · H help', 40, VIEW_H - 42, 16, COLORS.dim, 'left', 700);

  if (p.wrongWay && race.mode === 'race') {
    panel(ctx, VIEW_W / 2 - 170, 30, 340, 58, 14);
    text(ctx, '⚠ WRONG WAY', VIEW_W / 2, 60, 30, '#ff6b6b', 'center', 900);
  } else if (race.messageTimer > 0 && race.message) {
    text(ctx, race.message, VIEW_W / 2, 72, 44, COLORS.gold, 'center', 900);
  }
  if (p.offTrack && race.mode === 'race' && speedKmh(p) > 20) {
    text(ctx, 'OFF TRACK — GRASS IS SLOW', VIEW_W / 2, VIEW_H - 42, 18, '#ffd166', 'center', 800);
  }
}

function drawButtons(ctx, mode, mouse) {
  for (const b of getButtons(mode)) {
    const hover = mouse && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 14);
    ctx.fillStyle = hover ? '#25e6d4' : COLORS.teal;
    if (b.id === 'help') ctx.fillStyle = hover ? 'rgba(70,100,150,0.95)' : 'rgba(38,58,92,0.92)';
    ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 23, b.id === 'help' ? COLORS.text : '#07303a', 'center', 900);
  }
}

function drawTitle(ctx, race, mouse) {
  const shade = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  shade.addColorStop(0, 'rgba(8,14,28,0.88)');
  shade.addColorStop(0.52, 'rgba(8,14,28,0.55)');
  shade.addColorStop(1, 'rgba(8,14,28,0.05)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'AURORA COAST', 92, 128, 72, COLORS.text, 'left', 900);
  text(ctx, 'GRAND PRIX', 92, 196, 72, COLORS.teal, 'left', 900);
  text(ctx, 'Eight cars. Three laps. One dusk harbour circuit.', 94, 256, 23, COLORS.dim, 'left', 700);
  text(ctx, 'Beat Mira, Kobo and the pack around the lighthouse', 94, 292, 20, COLORS.dim, 'left', 600);
  text(ctx, 'hairpin, hit the teal boost pads, and mind the grass —', 94, 320, 20, COLORS.dim, 'left', 600);
  text(ctx, 'it eats your speed. The checkered line decides it all.', 94, 348, 20, COLORS.dim, 'left', 600);
  panel(ctx, 92, 382, 392, 64, 14);
  text(ctx, 'LAP 1 / 3', 116, 414, 24, COLORS.gold, 'left', 900);
  text(ctx, '8 RACERS', 262, 414, 24, COLORS.text, 'left', 900);
  drawButtons(ctx, 'title', mouse);
  text(ctx, 'Enter also starts · M mutes', 94, 632, 16, COLORS.dim, 'left', 600);
}

function drawCountdown(ctx, race) {
  const step = Math.ceil(race.countdown - 0.6);
  const label = step >= 1 ? String(step) : 'GO!';
  ctx.fillStyle = 'rgba(8,14,28,0.28)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, label, VIEW_W / 2, VIEW_H / 2 - 90, 150, step >= 1 ? COLORS.text : COLORS.teal, 'center', 900);
  text(ctx, 'AURORA COAST GP — 3 LAPS', VIEW_W / 2, VIEW_H / 2 + 16, 26, COLORS.gold, 'center', 900);
}

function drawHelp(ctx, race, mouse) {
  ctx.fillStyle = 'rgba(8,14,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 92, 600, 540, 20);
  text(ctx, 'HOW TO DRIVE', VIEW_W / 2, 148, 40, COLORS.text, 'center', 900);
  const lines = [
    ['W / ↑', 'accelerate'],
    ['S / ↓', 'brake, then reverse'],
    ['A D / ← →', 'steer (mouse hold also steers)'],
    ['SPACE', 'handbrake — drift the hairpin'],
    ['Teal pads', 'boost for 1.6 seconds'],
    ['Grass', 'slow. Barriers bounce. Cars shove.'],
    ['P / Esc', 'pause        H  help        M  mute'],
    ['R', 'restart the race'],
  ];
  lines.forEach(([key, what], i) => {
    text(ctx, key, 420, 212 + i * 42, 21, COLORS.gold, 'left', 900);
    text(ctx, what, 640, 212 + i * 42, 21, COLORS.text, 'left', 600);
  });
  text(ctx, 'Finish 3 laps before the pack. Lap, position and', VIEW_W / 2, 566 - 44, 19, COLORS.dim, 'center', 600);
  drawButtons(ctx, race.mode, mouse);
}

function drawPause(ctx, mouse) {
  ctx.fillStyle = 'rgba(8,14,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 300, 64, COLORS.text, 'center', 900);
  text(ctx, 'The harbour lights wait for no one. Well, except now.', VIEW_W / 2, 356, 21, COLORS.dim, 'center', 600);
  drawButtons(ctx, 'pause', mouse);
}

function drawFinish(ctx, race, mouse) {
  ctx.fillStyle = 'rgba(8,14,28,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 350, 64, 580, 512, 20);
  const place = race.finalOrder.findIndex((c) => c.spec.player) + 1;
  const headline = place === 1 ? '🏆 YOU WIN THE GP!' : `FINISHED ${place}${place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'} OF 8`;
  text(ctx, headline, VIEW_W / 2, 118, 42, place === 1 ? COLORS.gold : COLORS.text, 'center', 900);
  text(ctx, `Your time ${formatTime(race.player.finishTime)} · best lap ${formatTime(race.player.bestLap)}`, VIEW_W / 2, 164, 20, COLORS.dim, 'center', 700);
  race.finalOrder.forEach((car, i) => {
    const y = 212 + i * 42;
    if (car.spec.player) {
      ctx.fillStyle = 'rgba(25,211,197,0.20)';
      ctx.beginPath();
      ctx.roundRect(392, y - 19, 496, 38, 10);
      ctx.fill();
    }
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.roundRect(414, y - 11, 34, 22, 6);
    ctx.fill();
    text(ctx, `${i + 1}.`, 470, y, 22, COLORS.dim, 'left', 900);
    text(ctx, car.spec.name, 516, y, 22, COLORS.text, 'left', 800);
    const detail = car.finished ? formatTime(car.finishTime) : `lap ${car.lap} · still racing`;
    text(ctx, detail, 858, y, 20, COLORS.dim, 'right', 700);
  });
  drawButtons(ctx, 'finish', mouse);
}

export function render(ctx, race, mouse, t) {
  const cam = cameraFor(race);
  drawSeaAndIsland(ctx, cam, t);
  ctx.save();
  applyCamera(ctx, cam, race.shake);
  drawTrack(ctx);
  drawDecor(ctx, t);
  for (const p of race.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, t);
  ctx.restore();

  // Dusk vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 360, VIEW_W / 2, VIEW_H / 2, 860);
  vig.addColorStop(0, 'rgba(20,16,60,0)');
  vig.addColorStop(1, 'rgba(16,12,52,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (race.mode === 'title') drawTitle(ctx, race, mouse);
  else if (race.mode === 'countdown') {
    drawHud(ctx, race);
    drawCountdown(ctx, race);
  } else if (race.mode === 'race') drawHud(ctx, race);
  else if (race.mode === 'pause') {
    drawHud(ctx, race);
    drawPause(ctx, mouse);
  } else if (race.mode === 'help') {
    if (race.helpFrom === 'race' || race.helpFrom === 'pause') drawHud(ctx, race);
    drawHelp(ctx, race, mouse);
  } else if (race.mode === 'finish') drawFinish(ctx, race, mouse);
}
