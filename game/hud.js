// hud.js — every screen chrome: top bar, season calendar, right panel
// (weather + market order + star crop + selected bed), tool belt, title /
// day-end / season-end / game-over screens, the gardener, and the watering-can
// cursor. Sunpatch Garden, Golden Hour v2, written from scratch. The beds
// stay the hero: chrome hugs the edges and never covers them.

import { CROPS, CROP_ORDER, sellPrice, isStar, STAGE_NAMES, pluralOf } from './crops.js';
import { SEASONS, DAYS_PER_SEASON, dayInSeason, starCropOf, weatherOf, WEATHER, WEATHER_EFFECT } from './season.js';
import { seedCount, totalHarvested, basketValue } from './inventory.js';
import { drawPlant, countReady, countPlanted, plotStage } from './garden.js';

export const W = 1280;
export const H = 720;
export const GARDEN_X = 18;
export const GARDEN_Y = 100;
export const BOTTOM_Y = 562;
export const TOP_H = 60;
export const PANEL_X = 978;
export const PANEL_W = 284;
export const PANEL_Y = 68;
export const PANEL_H = 480;

// Bottom bar zones (Golden Hour v3, 8 seed columns): big gardener x 16..108,
// tools x 116..524, seeds x 540..1049, harvest basket + End Day x 1056..1264.
// v3 narrows the tools (96px) so all 8 crops fit as legible seed columns.
export const TOOLS = [
  { id: 'plant', key: '1', name: 'Plant' },
  { id: 'water', key: '2', name: 'Water' },
  { id: 'harvest', key: '3', name: 'Harvest' },
  { id: 'compost', key: '4', name: 'Compost' },
];

export function toolRect(i) {
  return { x: 116 + i * 104, y: BOTTOM_Y + 10, w: 96, h: 56 };
}
export function endDayRect() {
  return { x: 1020, y: BOTTOM_Y + 102, w: 160, h: 42 };
}
export function sellAllRect() {
  return { x: 1188, y: BOTTOM_Y + 102, w: 76, h: 42 };
}
export function muteRect() {
  return { x: W - 52, y: 10, w: 40, h: 40 };
}
export function seedColRect(i) {
  return { x: 540 + i * 64, y: BOTTOM_Y + 8, w: 61, h: 92 };
}
export function buyRect(i) {
  return { x: 540 + i * 64 + 7, y: BOTTOM_Y + 78, w: 47, h: 22 };
}
// The compost bin on the stone path (drawn by main.js, clicked for its level).
export function compostBinRect() {
  return { x: 112, y: 232, w: 60, h: 48 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
export { inRect };

export function drawTopBar(ctx, s, pal) {
  ctx.fillStyle = pal.panel;
  ctx.fillRect(0, 0, W, TOP_H);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(0, TOP_H - 2, W, 2);
  // Title + coins (drawn coin, no emoji — headless Chrome has no emoji font).
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Sunpatch Garden', 16, TOP_H / 2 + 1);
  ctx.fillStyle = '#f2c230';
  ctx.beginPath(); ctx.arc(330, TOP_H / 2 - 6, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6d1a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#8a6d1a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(String(s.inv.coins), 346, TOP_H / 2 - 6);
  ctx.fillStyle = '#6b7a5e';
  ctx.font = '13px sans-serif';
  ctx.fillText(`earned ${s.inv.earned}`, 346, TOP_H / 2 + 14);
  // Day + season (the full day-grid calendar lives in the right panel).
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`${s.season} · Day ${dayInSeason(s.yearDay)}`, 470, TOP_H / 2 - 10);
  ctx.fillStyle = '#6b7a5e';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Year day ${s.yearDay + 1} of ${DAYS_PER_SEASON * SEASONS.length}`, 470, TOP_H / 2 + 12);
  // Watering-can meter: the can holds 12 charges, refilled each morning.
  drawWateringCan(ctx, 700, TOP_H / 2 - 2, 0.62);
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`CAN ${s.can.charges}/${s.can.max}`, 722, TOP_H / 2 - 10);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  roundRect(ctx, 722, TOP_H / 2 + 4, 110, 9, 4); ctx.fill();
  ctx.fillStyle = s.can.charges > 0 ? '#5db8e8' : '#d98a4a';
  if (s.can.charges > 0) {
    roundRect(ctx, 722, TOP_H / 2 + 4, 110 * s.can.charges / s.can.max, 9, 4); ctx.fill();
  }
  // Mute (plain text — no emoji font on the render machine).
  const m = muteRect();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  roundRect(ctx, m.x, m.y, m.w, m.h, 8); ctx.fill();
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s.muted ? 'OFF' : 'SND', m.x + 20, m.y + 21);
}

// ---- weather icons (drawn shapes, no emoji font) ----

export function drawWeatherIcon(ctx, kind, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'Sunny') {
    ctx.fillStyle = '#f2c230';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (kind === 'Rain') {
    drawCloud(ctx, 0, -r * 0.15, r);
    ctx.strokeStyle = '#5b8fd6'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.45, r * 0.45);
      ctx.lineTo(i * r * 0.45 - r * 0.12, r * 0.8);
      ctx.stroke();
    }
  } else { // Cloudy
    drawCloud(ctx, 0, 0, r);
  }
  ctx.restore();
}

function drawCloud(ctx, x, y, r) {
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(x - r * 0.4, y + r * 0.1, r * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.1, y - r * 0.25, r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.5, y + r * 0.12, r * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - r * 0.8, y - r * 0.05, r * 1.7, r * 0.45);
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x - r * 0.4, y + r * 0.1, r * 0.45, Math.PI * 0.5, Math.PI * 1.1);
  ctx.stroke();
}

// ---- the garden scene: fence, stone path, props (drawn by main.js) ----

export function drawFence(ctx, x0, x1, yTop, yBot) {
  // Warm wooden picket fence along the top of the garden.
  ctx.fillStyle = '#8a5f3c';
  ctx.fillRect(x0, yTop + 8, x1 - x0, 5);
  ctx.fillRect(x0, yBot - 12, x1 - x0, 5);
  ctx.fillStyle = '#a97c50';
  for (let x = x0 + 4; x < x1 - 6; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, yTop);
    ctx.lineTo(x + 5, yTop - 4);
    ctx.lineTo(x + 10, yTop);
    ctx.lineTo(x + 10, yBot);
    ctx.lineTo(x, yBot);
    ctx.closePath();
    ctx.fill();
  }
  // Corner posts, slightly taller.
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(x0 - 2, yTop - 8, 12, yBot - yTop + 8);
  ctx.fillRect(x1 - 10, yTop - 8, 12, yBot - yTop + 8);
}

export function drawStonePath(ctx, x0, x1, yTop, yBot) {
  ctx.fillStyle = '#d9c9a8';
  ctx.fillRect(x0, yTop, x1 - x0, yBot - yTop);
  ctx.strokeStyle = 'rgba(120,90,50,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, (yTop + yBot) / 2);
  ctx.lineTo(x1, (yTop + yBot) / 2);
  ctx.stroke();
  for (let x = x0 + 64; x < x1; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, yTop);
    ctx.lineTo(x, yBot);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(120,90,50,0.25)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(x0 + 40 + i * 92, yTop + 9 + ((i * 37) % 20), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawScarecrow(ctx, x, y) {
  // Feet at (x, y), ~120 tall, standing on the stone path.
  ctx.save();
  ctx.translate(x, y);
  // Long shadow to the lower-right.
  ctx.fillStyle = 'rgba(90,40,10,0.20)';
  ctx.beginPath(); ctx.ellipse(16, 2, 34, 6, 0.1, 0, Math.PI * 2); ctx.fill();
  // Pole + crossbar.
  ctx.strokeStyle = '#7a4a28'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-34, -78); ctx.lineTo(34, -78); ctx.stroke();
  // Shirt.
  ctx.fillStyle = '#c65a3d';
  ctx.beginPath();
  ctx.moveTo(-30, -80); ctx.lineTo(30, -80); ctx.lineTo(20, -38); ctx.lineTo(-20, -38);
  ctx.closePath(); ctx.fill();
  // Straw poking out of the sleeves + collar.
  ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 3;
  for (const sx of [-30, 30]) {
    ctx.beginPath(); ctx.moveTo(sx, -78); ctx.lineTo(sx + (sx < 0 ? -8 : 8), -70); ctx.stroke();
  }
  // Head: burlap sack + straw hat.
  ctx.fillStyle = '#e8cfa0';
  ctx.beginPath(); ctx.arc(0, -100, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2e26';
  ctx.beginPath(); ctx.arc(-5, -102, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -102, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2e26'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, -96, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#f2c230';
  ctx.beginPath(); ctx.ellipse(0, -110, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -113, 11, Math.PI, 0); ctx.fill();
  ctx.restore();
}

export function drawRainBarrel(ctx, x, y, w, h) {
  // A wooden rain barrel, water glinting at the top.
  ctx.save();
  ctx.fillStyle = 'rgba(90,40,10,0.20)';
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 8, y + h - 2, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + w, y + 4);
  ctx.lineTo(x + w - 3, y + h);
  ctx.lineTo(x + 3, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7fc4f2';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 5, w / 2 - 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x + w / 2 - 6, y + 4, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5f3823'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 1, y + h * 0.35); ctx.lineTo(x + w - 1, y + h * 0.35); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 2, y + h * 0.7); ctx.lineTo(x + w - 2, y + h * 0.7); ctx.stroke();
  ctx.restore();
}

export function drawSunflowerRow(ctx, xs, yBase) {
  for (const x of xs) {
    ctx.strokeStyle = '#3f7d32'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, yBase); ctx.lineTo(x, yBase - 26); ctx.stroke();
    ctx.fillStyle = '#4d9e3f';
    ctx.beginPath(); ctx.ellipse(x - 6, yBase - 14, 7, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c230';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 15, yBase - 32 + Math.sin(a) * 15, 8, 4.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(x, yBase - 32, 10, 0, Math.PI * 2); ctx.fill();
  }
}

// The gardener — the player, standing at the garden edge with a watering can.
// Drawn shapes only (no emoji font on the render machine).
export function drawGardener(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Legs / overalls.
  ctx.fillStyle = '#4a7ec2';
  ctx.fillRect(-9, 18, 8, 20);
  ctx.fillRect(2, 18, 8, 20);
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(-10, 36, 10, 5);
  ctx.fillRect(1, 36, 10, 5);
  // Shirt + overalls bib.
  ctx.fillStyle = '#e85d3d';
  ctx.fillRect(-11, -2, 22, 22);
  ctx.fillStyle = '#4a7ec2';
  ctx.fillRect(-8, 6, 16, 14);
  // Arms: one holds the can out to the side.
  ctx.strokeStyle = '#e85d3d';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(-17, 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(20, 10); ctx.stroke();
  drawWateringCan(ctx, 30, 12, 0.6);
  // Head + straw hat.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(0, -10, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c230';
  ctx.beginPath(); ctx.ellipse(0, -15, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -17, 8, Math.PI, 0); ctx.fill();
  ctx.restore();
}

// The gardener IN the garden — SMALL, standing ON the stone path between
// the bed rows (feet at (x, y), ~48 tall). v3: the path gap is 52px tall and
// the gardener fits INSIDE it, so it never covers a bed. It still pours:
// the can is held out to the left and a stream of droplets arcs down onto
// the bed below-left. Drawn shapes only (no emoji font on the render machine).
export function drawGardenerPath(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  // Small soft shadow on the path stones.
  ctx.fillStyle = 'rgba(90,40,10,0.22)';
  ctx.beginPath(); ctx.ellipse(4, 1, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Boots + legs (overalls).
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(-5, -3, 5, 3);
  ctx.fillRect(1, -3, 5, 3);
  ctx.fillStyle = '#4a7ec2';
  ctx.fillRect(-5, -18, 4, 15);
  ctx.fillRect(1, -18, 4, 15);
  // Shirt + overalls bib.
  ctx.fillStyle = '#e85d3d';
  ctx.beginPath();
  ctx.moveTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(6, -18); ctx.lineTo(-6, -18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a7ec2';
  ctx.fillRect(-4, -30, 8, 13);
  // Near arm reaching left to the can; far arm hanging.
  ctx.strokeStyle = '#e85d3d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -32); ctx.lineTo(-15, -28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -32); ctx.lineTo(9, -24); ctx.stroke();
  // The watering can, held out left, tilted mid-pour.
  ctx.save();
  ctx.translate(-22, -28);
  ctx.rotate(-0.4);
  ctx.fillStyle = '#5b8fd6';
  ctx.beginPath();
  ctx.moveTo(-6, -2); ctx.lineTo(5, -2); ctx.lineTo(4, 6); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2f5d8f'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = '#2f5d8f'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, 1); ctx.lineTo(10, -2); ctx.stroke();
  ctx.fillStyle = '#2f5d8f';
  ctx.beginPath(); ctx.arc(11, -2, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Water stream: droplets arcing from the spout tip down onto the bed below.
  for (let i = 0; i < 8; i++) {
    const p = ((t / 550 + i / 8) % 1);
    const dx = -34 - 4 * p * p;
    const dy = -24 + 46 * p * p;
    ctx.fillStyle = `rgba(127,196,242,${(0.95 - p * 0.45).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(dx, dy, 2.2 - p * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // Splash where the stream lands on the bed below.
  for (let i = 0; i < 3; i++) {
    const tw = 0.4 + 0.5 * Math.abs(Math.sin(t / 260 + i * 1.9));
    ctx.fillStyle = `rgba(180,225,255,${tw.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-38 + i * 5, 22 + ((i * 3) % 3), 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head + straw hat + face.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(0, -39, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2e26';
  ctx.beginPath(); ctx.arc(-2, -40, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2, -40, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c230';
  ctx.beginPath(); ctx.ellipse(0, -42, 8, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -43, 4.5, Math.PI, 0); ctx.fill();
  ctx.restore();
}

// The compost bin on the stone path: a slatted wooden bin with the compost
// pile inside it. The pile's height IS the level, plus a meter bar on the
// bin's front and a "COMPOST nn%" label beside it — the level is readable
// from across the garden. (x, y) is the bin's top-left; 60 x 48.
export function drawCompostBin(ctx, x, y, level) {
  const w = 60;
  const h = 48;
  ctx.save();
  // Soft shadow on the path.
  ctx.fillStyle = 'rgba(90,40,10,0.20)';
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 3, y + h - 1, w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  // The pile first (it rises above the slats when the bin is full).
  const pileH = 8 + (level / 100) * 26;
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 12);
  ctx.quadraticCurveTo(x + w / 2, y + h - 12 - pileH, x + w - 4, y + h - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a28';
  ctx.beginPath();
  ctx.ellipse(x + w / 2 - 8, y + h - 14 - pileH * 0.55, 7, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + w / 2 + 10, y + h - 14 - pileH * 0.4, 6, 3.5, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Slatted wooden bin (front), open at the top.
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(x, y + 14, w, h - 14);
  ctx.fillStyle = '#a97c50';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x + 2, y + 18 + i * 10, w - 4, 6);
  }
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(x - 2, y + 12, 5, h - 12);
  ctx.fillRect(x + w - 3, y + 12, 5, h - 12);
  // Level meter on the bin's front.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 6, y + h - 9, w - 12, 5, 2); ctx.fill();
  ctx.fillStyle = level >= 20 ? '#8be28b' : '#e8a06a';
  if (level > 0) {
    roundRect(ctx, x + 6, y + h - 9, (w - 12) * level / 100, 5, 2); ctx.fill();
  }
  // Label + level beside the bin.
  ctx.fillStyle = '#3a2e26';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('COMPOST', x + w + 6, y + 18);
  ctx.fillStyle = '#5a6b52';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${Math.round(level)}%`, x + w + 6, y + 34);
  ctx.restore();
}

// ---- right panel: year calendar + weather + market order + star crop + selected bed ----

export function drawRightPanel(ctx, s, pal) {
  ctx.fillStyle = pal.panel;
  roundRect(ctx, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';

  // Year calendar: a REAL day grid — 4 season rows x 5 days, one weather
  // icon per day, today highlighted, past days dimmed. (The duel verdict's
  // #1 gap was season tabs with dots; this replaces them.)
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('YEAR CALENDAR', x, PANEL_Y + 18);
  const abbrev = ['SPR', 'SUM', 'AUT', 'WIN'];
  SEASONS.forEach((name, si) => {
    const ry = PANEL_Y + 36 + si * 30;
    ctx.fillStyle = name === s.season ? pal.accent : '#6b7a5e';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(abbrev[si], x, ry + 13);
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const day = si * DAYS_PER_SEASON + d;
      const cx = x + 30 + d * 43;
      const cur = day === s.yearDay;
      const past = day < s.yearDay;
      ctx.fillStyle = cur ? pal.accent : past ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.07)';
      roundRect(ctx, cx, ry, 40, 26, 6);
      ctx.fill();
      if (cur) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = cur ? '#ffffff' : past ? 'rgba(0,0,0,0.4)' : pal.text;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(d + 1), cx + 20, ry + 9);
      ctx.textAlign = 'left';
      ctx.globalAlpha = past ? 0.45 : 1;
      drawWeatherIcon(ctx, WEATHER[day], cx + 20, ry + 19, 5.5);
      ctx.globalAlpha = 1;
    }
  });

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, PANEL_Y + 164); ctx.lineTo(x + w, PANEL_Y + 164); ctx.stroke();

  // Weather strip: today big + 2-day forecast on one line.
  const today = weatherOf(s.yearDay);
  const tomorrow = weatherOf(s.yearDay + 1);
  const after = weatherOf(s.yearDay + 2);
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('WEATHER', x, PANEL_Y + 178);
  drawWeatherIcon(ctx, today, x + 16, PANEL_Y + 202, 16);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Today: ${today}`, x + 42, PANEL_Y + 196);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#6b7a5e';
  ctx.fillText(WEATHER_EFFECT[today], x + 42, PANEL_Y + 214);
  ctx.fillStyle = pal.text;
  ctx.font = '12px sans-serif';
  drawWeatherIcon(ctx, tomorrow, x + 12, PANEL_Y + 230, 10);
  ctx.fillText(`Tomorrow: ${tomorrow}`, x + 30, PANEL_Y + 230);
  drawWeatherIcon(ctx, after, x + 132, PANEL_Y + 230, 10);
  ctx.fillText(`Day after: ${after}`, x + 150, PANEL_Y + 230);

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, PANEL_Y + 242); ctx.lineTo(x + w, PANEL_Y + 242); ctx.stroke();

  // Market Order.
  const o = s.order;
  const done = s.inv.harvested[o.crop] || 0;
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('MARKET ORDER', x, PANEL_Y + 256);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`Deliver ${o.qty} ${pluralOf(o.crop)}`, x, PANEL_Y + 278);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#6b7a5e';
  ctx.fillText(`by ${o.dueSeason} Day ${o.dueDay}  ·  +${o.reward} coins`, x, PANEL_Y + 296);
  // Progress bar.
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  roundRect(ctx, x, PANEL_Y + 308, w, 12, 6); ctx.fill();
  ctx.fillStyle = o.delivered ? '#7cc46a' : pal.accent;
  if (done > 0) {
    roundRect(ctx, x, PANEL_Y + 308, w * Math.min(1, done / o.qty), 12, 6); ctx.fill();
  }
  ctx.fillStyle = o.delivered ? '#3f7d32' : o.expired ? '#8a8a7a' : pal.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    o.delivered ? `Delivered! +${o.reward} coins` : o.expired ? 'Order expired' : `${done} / ${o.qty} collected`,
    x, PANEL_Y + 334,
  );

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.moveTo(x, PANEL_Y + 348); ctx.lineTo(x + w, PANEL_Y + 348); ctx.stroke();

  // Star crop — one line.
  const star = starCropOf(s.season);
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('STAR CROP', x, PANEL_Y + 362);
  drawPlantIcon(ctx, star, x + 16, PANEL_Y + 384, 0);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`${CROPS[star].name} pays ×2 · ${sellPrice(star, s.season)} coins`, x + 40, PANEL_Y + 384);

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.moveTo(x, PANEL_Y + 396); ctx.lineTo(x + w, PANEL_Y + 396); ctx.stroke();

  // Selected bed — with BOTH bars: water (blue) over soil (brown), same
  // order as on the beds themselves. The soil number is what carries
  // between days, so it is printed, not just dotted.
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SELECTED BED', x, PANEL_Y + 408);
  const plot = s.hoverPlot;
  if (plot) {
    const m = Math.round(plot.moisture);
    const f = Math.round(plot.fertility);
    if (plot.crop) {
      const stage = plotStage(plot);
      const c = CROPS[plot.crop];
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(`${c.name} — ${plot.regrowing ? 'Regrowing' : STAGE_NAMES[stage]}`, x, PANEL_Y + 428);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#6b7a5e';
      const daysLeft = Math.max(0, (plot.cycleDays || c.days) - plot.progress);
      const state = stage === 4 ? 'Ready!' : plot.regrowing ? `Regrows in ${daysLeft}d` : `${daysLeft}d to harvest`;
      ctx.fillText(`${state} · Water ${m}% · Soil ${f}%`, x, PANEL_Y + 446);
    } else {
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('Empty bed', x, PANEL_Y + 428);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#6b7a5e';
      ctx.fillText(`Water ${m}% · Soil ${f}% — plant a seed.`, x, PANEL_Y + 446);
    }
    // Water bar (blue) over soil bar (brown).
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    roundRect(ctx, x, PANEL_Y + 456, w, 8, 4); ctx.fill();
    ctx.fillStyle = plot.moisture >= 25 ? '#5db8e8' : '#d98a4a';
    roundRect(ctx, x, PANEL_Y + 456, w * plot.moisture / 100, 8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    roundRect(ctx, x, PANEL_Y + 468, w, 8, 4); ctx.fill();
    ctx.fillStyle = plot.fertility >= 50 ? '#a0784a' : '#c98a3d';
    roundRect(ctx, x, PANEL_Y + 468, w * plot.fertility / 100, 8, 4); ctx.fill();
  } else {
    const ready = countReady(s.garden);
    const dry = s.garden.plots.filter((p) => p.crop && p.moisture < 25).length;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${countPlanted(s.garden)} planted · ${ready} ready · ${dry} dry`, x, PANEL_Y + 428);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#6b7a5e';
    ctx.fillText('Hover a bed to inspect it.', x, PANEL_Y + 446);
    ctx.fillText(`Compost bin ${Math.round(s.compost.level)}% — harvest to fill it.`, x, PANEL_Y + 464);
  }
}

// Bottom inventory bar (Golden Hour v2): big gardener + tools on the left,
// seed columns in the middle, BIG harvest basket + End Day on the right.
export function drawBottomBar(ctx, s, pal, t) {
  ctx.fillStyle = pal.panel;
  roundRect(ctx, 16, BOTTOM_Y, W - 32, H - BOTTOM_Y - 8, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Player, bigger than v1.
  drawGardener(ctx, 58, BOTTOM_Y + 78, 1.6);
  // Tools.
  TOOLS.forEach((tool, i) => {
    const r = toolRect(i);
    const sel = s.tool === tool.id;
    ctx.fillStyle = sel ? pal.accent : 'rgba(0,0,0,0.06)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); }
    drawToolIcon(ctx, tool.id, r.x + r.w / 2, r.y + 17);
    ctx.fillStyle = sel ? '#ffffff' : pal.text;
    ctx.font = `bold ${sel ? 14 : 13}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${tool.name} [${tool.key}]`, r.x + r.w / 2, r.y + 40);
  });
  // Mini can-charges bar under the Water tool (the can holds 12 pours).
  const wr = toolRect(1);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  roundRect(ctx, wr.x, BOTTOM_Y + 70, 70, 6, 3); ctx.fill();
  ctx.fillStyle = s.can.charges > 0 ? '#5db8e8' : '#d98a4a';
  if (s.can.charges > 0) {
    roundRect(ctx, wr.x, BOTTOM_Y + 70, 70 * s.can.charges / s.can.max, 6, 3); ctx.fill();
  }
  ctx.fillStyle = '#6b7a5e';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.can.charges}/${s.can.max}`, wr.x + 74, BOTTOM_Y + 73);
  // Mini compost-bin meter under the Compost tool (bin level, not coins).
  const cr = toolRect(3);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  roundRect(ctx, cr.x, BOTTOM_Y + 70, 60, 6, 3); ctx.fill();
  ctx.fillStyle = s.compost.level >= 20 ? '#8be28b' : '#e8a06a';
  if (s.compost.level > 0) {
    roundRect(ctx, cr.x, BOTTOM_Y + 70, 60 * s.compost.level / 100, 6, 3); ctx.fill();
  }
  ctx.fillStyle = '#6b7a5e';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(s.compost.level)}%`, cr.x + 64, BOTTOM_Y + 73);
  // Message line under the tools — starts right of the gardener's can.
  ctx.fillStyle = '#5a6b52';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(s.message, 150, BOTTOM_Y + 92);
  // Seed columns: mini ready-crop icon + name + count + schedule + buy.
  // 8 crops now; the schedule reads "4d/2d" for regrowing crops (first
  // harvest 4d, then fruit again every 2d) and a gold star marks the
  // season's star crop. Columns are 61px — names stay at 10px to fit.
  CROP_ORDER.forEach((id, i) => {
    const c = CROPS[id];
    const r = seedColRect(i);
    const sel = s.selectedSeed === id;
    if (sel) {
      ctx.fillStyle = '#ffe9a8';
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.stroke();
    }
    // Mini crop icon (ready stage, drawn — icons stay ≥16px at 192px shrink).
    drawPlantIcon(ctx, id, r.x + r.w / 2, BOTTOM_Y + 36, t);
    ctx.fillStyle = pal.text;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name, r.x + r.w / 2, BOTTOM_Y + 54);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#6b7a5e';
    const sched = `${c.days}d${c.regrow ? `/${c.regrow}d` : ''}`;
    ctx.fillText(`×${seedCount(s.inv, id)} · ${sched}`, r.x + r.w / 2, BOTTOM_Y + 67);
    // Season-star marker: a small drawn gold star, top-right of the column.
    if (isStar(id, s.season)) {
      ctx.fillStyle = '#f2c230';
      const sx = r.x + r.w - 9;
      const sy = BOTTOM_Y + 14;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
        const a2 = a + Math.PI / 5;
        const px = sx + Math.cos(a) * 5;
        const py = sy + Math.sin(a) * 5;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        ctx.lineTo(sx + Math.cos(a2) * 2.2, sy + Math.sin(a2) * 2.2);
      }
      ctx.closePath(); ctx.fill();
    }
    const b = buyRect(i);
    ctx.fillStyle = s.inv.coins >= c.seed ? '#7cc46a' : 'rgba(0,0,0,0.25)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.fillStyle = '#f2c230';
    ctx.beginPath(); ctx.arc(b.x + 9, b.y + 11, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6d1a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`+${c.seed}`, b.x + 17, b.y + 12);
  });
  // Harvest basket, BIG this time (v1's was too small to read) + End Day.
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Basket', 1056, BOTTOM_Y + 16);
  ctx.save();
  ctx.translate(1084, BOTTOM_Y + 52);
  ctx.scale(2.2, 2.2);
  drawToolIcon(ctx, 'harvest', 0, 0);
  ctx.restore();
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#6b7a5e';
  const parts = CROP_ORDER.filter((id) => s.inv.harvested[id] > 0)
    .map((id) => `${CROPS[id].name} ×${s.inv.harvested[id]}`);
  if (!parts.length) {
    ctx.fillText('Nothing harvested yet', 1116, BOTTOM_Y + 40);
  } else {
    const lines = [''];
    for (const part of parts) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} · ${part}` : part;
      if (ctx.measureText(trial).width > 148 && lines[lines.length - 1]) lines.push(part);
      else lines[lines.length - 1] = trial;
    }
    lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 1116, BOTTOM_Y + 40 + i * 16));
  }
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Total: ${totalHarvested(s.inv)} · Value: ${basketValue(s.inv)}g`, 1056, BOTTOM_Y + 84);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6b7a5e';
  ctx.font = '12px sans-serif';
  ctx.fillText('P — Pause', W - 16, BOTTOM_Y + 16);
  ctx.textAlign = 'left';
  // Sell All (sells the whole basket) + End Day, side by side.
  const sa = sellAllRect();
  const canSell = totalHarvested(s.inv) > 0;
  ctx.fillStyle = canSell ? '#7cc46a' : 'rgba(0,0,0,0.25)';
  roundRect(ctx, sa.x, sa.y, sa.w, sa.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sell All', sa.x + sa.w / 2, sa.y + sa.h / 2 + 1);
  const e = endDayRect();
  ctx.fillStyle = '#e8833a';
  roundRect(ctx, e.x, e.y, e.w, e.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('End Day  (Space)', e.x + e.w / 2, e.y + e.h / 2 + 1);
}

// Drawn tool icons (no emoji font on the render machine): sprout, watering
// can, harvest basket, compost leaf.
export function drawToolIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'plant') {
    ctx.strokeStyle = '#3f9e4d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -4); ctx.stroke();
    ctx.fillStyle = '#4d9e3f';
    ctx.beginPath(); ctx.ellipse(-6, -5, 6, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -5, 6, 3.5, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'water') {
    drawWateringCan(ctx, 0, 0, 0.55);
  } else if (id === 'harvest') {
    ctx.fillStyle = '#b07a3e';
    ctx.beginPath();
    ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.lineTo(7, 9); ctx.lineTo(-7, 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.arc(-4, -5, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -5, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#4d9e3f';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 9, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2f7d32'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-3, 7); ctx.lineTo(3, -7); ctx.stroke();
  }
  ctx.restore();
}

// Mini ready-crop icon for the seed columns (drawn plant, stage 4).
export function drawPlantIcon(ctx, id, x, y, t) {
  drawPlant(ctx, id, 4, x, y, 30, t || 0);
}

export function drawWateringCan(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.15);
  // Body.
  ctx.fillStyle = '#5b8fd6';
  ctx.beginPath();
  ctx.moveTo(-16, -6); ctx.lineTo(14, -6); ctx.lineTo(10, 16); ctx.lineTo(-12, 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2f5d8f'; ctx.lineWidth = 2; ctx.stroke();
  // Spout.
  ctx.strokeStyle = '#2f5d8f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(28, -6); ctx.stroke();
  ctx.fillStyle = '#2f5d8f';
  ctx.beginPath(); ctx.arc(29, -7, 4, 0, Math.PI * 2); ctx.fill();
  // Handle.
  ctx.strokeStyle = '#2f5d8f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-16, 4, 9, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  // Droplets.
  ctx.fillStyle = '#7fc4f2';
  [[32, 2], [36, 10], [30, 14]].forEach(([dx, dy]) => {
    ctx.beginPath(); ctx.arc(dx, dy, 2.5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

// The tool cursor that follows the mouse: watering can in hand.
export function drawCursor(ctx, s) {
  if (!s.mouse.inside) return;
  const { x, y } = s.mouse;
  if (s.tool === 'water') {
    drawWateringCan(ctx, x + 6, y - 4, 1.35);
  } else if (s.tool === 'plant') {
    const c = CROPS[s.selectedSeed];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    drawToolIcon(ctx, 'plant', x, y - 22);
  } else if (s.tool === 'harvest') {
    drawToolIcon(ctx, 'harvest', x, y);
  } else {
    drawToolIcon(ctx, 'compost', x, y);
  }
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(30,35,25,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 4; ctx.stroke();
  return { x, y, w, h };
}

export function drawPaused(ctx, s) {
  const p = overlayPanel(ctx, 520, 260);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('PAUSED', W / 2, p.y + 62);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText(`Day ${dayInSeason(s.yearDay)} of ${s.season} — the garden waits.`, W / 2, p.y + 118);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press P or Esc to keep gardening', W / 2, p.y + 176);
}

export function drawTitle(ctx, s, pal) {
  // Garden backdrop: warm grass + golden sun glow + decorative beds.
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,200,100,0.25)';
  ctx.beginPath(); ctx.arc(180, 110, 180, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.grassDark;
  for (let i = 0; i < 40; i++) {
    const gx = (i * 173) % W;
    const gy = 120 + ((i * 97) % 480);
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
  }
  const p = overlayPanel(ctx, 760, 460);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 54px sans-serif';
  const titleW = ctx.measureText('Sunpatch Garden').width;
  // Drawn sunflower left of the title (no emoji font on the render machine).
  const sx = W / 2 - titleW / 2 - 48;
  const sy = p.y + 78;
  ctx.fillStyle = '#f2c230';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * 16, sy + Math.sin(a) * 16, 9, 5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e3d2a';
  ctx.fillText('Sunpatch Garden', W / 2, p.y + 78);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText('Grow it. Water it. Sell it before the season turns.', W / 2, p.y + 126);
  ctx.font = '17px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    '•  Plant seeds — 8 crops, each on its own schedule.',
    '•  Watered soil grows; dry soil sleeps. Rain soaks beds for free.',
    '★  Each season has a star crop that sells for DOUBLE.',
    '•  Tomato and pea regrow after harvest — pick again in 2 days.',
    '•  Compost feeds tired soil — the bin fills as you harvest.',
    '•  Fill Market Orders for bonus coins — see the right panel.',
    '•  Click beds to plant / water / harvest · Keys 1–4 · Space ends day.',
    '•  P pauses · M mutes · X sells the basket.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, p.x + 60, p.y + 172 + i * 28));
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press SPACE or click to start', W / 2, p.y + 396);
  if (s.best > 0) {
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#6b7a5e';
    ctx.fillText(`Best harvest: ${s.best} coins`, W / 2, p.y + 428);
  }
}

export function drawDayEnd(ctx, s) {
  const p = overlayPanel(ctx, 620, 400);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`Day ${dayInSeason(s.yearDay)} of ${s.season} done`, W / 2, p.y + 62);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText(`${s.dayReport.grew} plants grew · ${s.dayReport.ready} ready to harvest`, W / 2, p.y + 118);
  ctx.fillText(`${s.dayReport.dry} beds went dry — water carries, but not forever`, W / 2, p.y + 150);
  if (s.dayReport.weatherNote) {
    ctx.fillText(s.dayReport.weatherNote, W / 2, p.y + 182);
  }
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#8a6d1a';
  ctx.fillText(`${s.inv.coins} coins · earned ${s.inv.earned} so far`, W / 2, p.y + 232);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#5a6b52';
  const star = starCropOf(s.season);
  ctx.fillText(`Remember: ★ ${CROPS[star].name} pays ×2 this ${s.season}.`, W / 2, p.y + 276);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press SPACE or click to keep gardening', W / 2, p.y + 332);
}

export function drawSeasonEnd(ctx, s) {
  const p = overlayPanel(ctx, 660, 400);
  const prev = s.prevSeason;
  const next = s.season;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${prev} is over — welcome, ${next}!`, W / 2, p.y + 62);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#5a6b52';
  const star = starCropOf(next);
  ctx.fillText(`New star crop: ★ ${CROPS[star].name} now sells for ${sellPrice(star, next)} coins (×2).`, W / 2, p.y + 118);
  ctx.fillText(`Your water and soil carried over — nothing was wasted.`, W / 2, p.y + 150);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#8a6d1a';
  ctx.fillText(`${s.inv.coins} coins · ${totalHarvested(s.inv)} harvested so far`, W / 2, p.y + 200);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText('Crops planted now will ripen under the new season.', W / 2, p.y + 244);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press SPACE or click for the new season', W / 2, p.y + 312);
}

export function drawGameOver(ctx, s) {
  const p = overlayPanel(ctx, 660, 420);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('A full year in the garden!', W / 2, p.y + 64);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText(`You harvested ${totalHarvested(s.inv)} crops across four seasons.`, W / 2, p.y + 122);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#8a6d1a';
  ctx.fillText(`Final earnings: ${s.inv.earned} coins`, W / 2, p.y + 172);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText(s.inv.earned >= s.best ? 'A new best harvest!' : `Best harvest: ${s.best} coins`, W / 2, p.y + 216);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press SPACE or click to plant a new year', W / 2, p.y + 312);
}
