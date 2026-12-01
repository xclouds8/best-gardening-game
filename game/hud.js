// hud.js — every screen chrome: top bar, season calendar, side panel, tool belt,
// title / day-end / season-end / game-over screens, and the watering-can cursor.
// Sunpatch Garden, written from scratch. The beds stay the hero: chrome hugs
// the edges and never covers them.

import { CROPS, CROP_ORDER, sellPrice, isStar } from './crops.js';
import { SEASONS, DAYS_PER_SEASON, dayInSeason, starCropOf } from './season.js';
import { seedCount, totalHarvested } from './inventory.js';
import { drawPlant } from './garden.js';

export const W = 1280;
export const H = 720;
export const GARDEN_X = 18;
export const GARDEN_Y = 68;
export const BOTTOM_Y = 562;
export const TOP_H = 60;

// Bottom bar zones (variant A — Farm Dashboard: top calendar, beds hero,
// bottom inventory). Player figure x 16..84, tools x 88..544, seeds x 560..1010,
// harvest + End Day x 1020..1264.
export const TOOLS = [
  { id: 'plant', key: '1', name: 'Plant' },
  { id: 'water', key: '2', name: 'Water' },
  { id: 'harvest', key: '3', name: 'Harvest' },
  { id: 'compost', key: '4', name: 'Compost' },
];

export function toolRect(i) {
  return { x: 88 + i * 116, y: BOTTOM_Y + 10, w: 108, h: 56 };
}
export function endDayRect() {
  return { x: 1020, y: BOTTOM_Y + 102, w: 244, h: 42 };
}
export function muteRect() {
  return { x: W - 52, y: 10, w: 40, h: 40 };
}
export function seedColRect(i) {
  return { x: 560 + i * 75, y: BOTTOM_Y + 8, w: 72, h: 92 };
}
export function buyRect(i) {
  return { x: 560 + i * 75 + 8, y: BOTTOM_Y + 78, w: 56, h: 22 };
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
  // Season calendar: four chips, current highlighted, day dots inside.
  const season = s.season;
  const chipW = 118;
  const startX = 470;
  SEASONS.forEach((name, i) => {
    const x = startX + i * (chipW + 8);
    const cur = name === season;
    ctx.fillStyle = cur ? pal.accent : 'rgba(0,0,0,0.08)';
    roundRect(ctx, x, 10, chipW, 40, 10);
    ctx.fill();
    if (cur) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = cur ? '#ffffff' : pal.text;
    ctx.font = `bold ${cur ? 15 : 14}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(name, x + chipW / 2, 24);
    // Day dots.
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      ctx.beginPath();
      ctx.arc(x + 22 + d * 16, 40, 4, 0, Math.PI * 2);
      ctx.fillStyle = cur && d < dayInSeason(s.yearDay) ? '#ffffff' : 'rgba(0,0,0,0.25)';
      if (!cur) ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fill();
    }
  });
  // (Day count also lives in the season card; chips carry the day dots.)
  // Star crop callout.
  const star = starCropOf(season);
  ctx.fillStyle = '#fff3c4';
  roundRect(ctx, 1000, 10, 172, 40, 10);
  ctx.fill();
  ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#5d3416';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`★ ${CROPS[star].name} pays ×2`, 1086, 24);
  ctx.font = '12px sans-serif';
  ctx.fillText(`${season} star crop`, 1086, 40);
  // Mute (plain text — no emoji font on the render machine).
  const m = muteRect();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  roundRect(ctx, m.x, m.y, m.w, m.h, 8); ctx.fill();
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s.muted ? 'OFF' : 'SND', m.x + 20, m.y + 21);
}

// The gardener — the player, standing at the garden edge with a watering can.
// Drawn shapes only (no emoji font on the render machine).
export function drawGardener(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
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

// Bottom inventory bar (variant A — Farm Dashboard): player + tools on the
// left, seed columns in the middle, harvest basket + End Day on the right.
// Thin edge strip only; the beds stay the hero.
export function drawBottomBar(ctx, s, pal, t) {
  ctx.fillStyle = pal.panel;
  roundRect(ctx, 16, BOTTOM_Y, W - 32, H - BOTTOM_Y - 8, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Player.
  drawGardener(ctx, 48, BOTTOM_Y + 62);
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
  // Message line under the tools.
  ctx.fillStyle = '#5a6b52';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(s.message, 88, BOTTOM_Y + 92);
  // Seed columns: mini ready-crop icon + name + count + buy button.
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
    drawPlantIcon(ctx, id, r.x + r.w / 2, BOTTOM_Y + 38, t);
    ctx.fillStyle = pal.text;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name, r.x + r.w / 2, BOTTOM_Y + 56);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#6b7a5e';
    ctx.fillText(`×${seedCount(s.inv, id)} · ${c.days}d${isStar(id, s.season) ? ' ★×2' : ''}`, r.x + r.w / 2, BOTTOM_Y + 70);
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
  // Harvest basket + End Day, right zone.
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Basket', 1020, BOTTOM_Y + 16);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#6b7a5e';
  const parts = CROP_ORDER.filter((id) => s.inv.harvested[id] > 0)
    .map((id) => `${CROPS[id].name} ×${s.inv.harvested[id]}`);
  if (!parts.length) {
    ctx.fillText('Nothing harvested yet', 1020, BOTTOM_Y + 36);
  } else {
    const lines = [''];
    for (const part of parts) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} · ${part}` : part;
      if (ctx.measureText(trial).width > 244 && lines[lines.length - 1]) lines.push(part);
      else lines[lines.length - 1] = trial;
    }
    lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 1020, BOTTOM_Y + 36 + i * 16));
  }
  ctx.fillStyle = pal.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Total: ${totalHarvested(s.inv)} · Earned: ${s.inv.earned}`, 1020, BOTTOM_Y + 84);
  const e = endDayRect();
  ctx.fillStyle = '#e8833a';
  roundRect(ctx, e.x, e.y, e.w, e.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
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

export function drawTitle(ctx, s, pal) {
  // Garden backdrop: grass + decorative beds with mixed stages.
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 0, W, H);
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
    '•  Plant seeds in the beds — every crop ripens on its own schedule.',
    '•  Watered soil grows; dry soil sleeps. Water carries to tomorrow.',
    '★  Each season has a star crop that sells for DOUBLE — plant now,',
    '     or wait for the season that loves it?',
    '•  Harvest when READY, earn coins, buy more seeds.',
    '•  Click beds to plant / water / harvest · Keys 1–4 tools · Space ends the day.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, p.x + 60, p.y + 178 + i * 32));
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
  const p = overlayPanel(ctx, 620, 380);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2e3d2a';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`Day ${dayInSeason(s.yearDay)} of ${s.season} done`, W / 2, p.y + 62);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#5a6b52';
  ctx.fillText(`${s.dayReport.grew} plants grew · ${s.dayReport.ready} ready to harvest`, W / 2, p.y + 118);
  ctx.fillText(`${s.dayReport.dry} beds went dry — water carries, but not forever`, W / 2, p.y + 150);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#8a6d1a';
  ctx.fillText(`${s.inv.coins} coins · earned ${s.inv.earned} so far`, W / 2, p.y + 200);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#5a6b52';
  const star = starCropOf(s.season);
  ctx.fillText(`Remember: ★ ${CROPS[star].name} pays ×2 this ${s.season}.`, W / 2, p.y + 244);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e8833a';
  ctx.fillText('Press SPACE or click to keep gardening', W / 2, p.y + 312);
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

