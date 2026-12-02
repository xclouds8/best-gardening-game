// garden.js — the bed grid and the plants that grow in it. Sunpatch Garden, from scratch.
// 4 x 3 BIG beds (Golden Hour v2): fewer, larger beds so every plant reads at
// 300px wide. Each plot holds one crop, its growth progress, moisture and
// fertility. Every crop is drawn recognisably at every stage: seed dots,
// sprout leaves, growing stems, flowering buds, and the ready crop itself.
// Rows are NOT evenly spaced: a stone path runs between row 0 and row 1,
// where the gardener stands. ROW_YS is the top y of each row.
// v3: the path gap is 52px tall (row 0 ends 228, row 1 starts 280) so the
// gardener fits INSIDE it and never covers a bed. Tomato and pea REGROW:
// after harvest they fruit again in 2 days (up to 2 extra harvests).
// Every bed shows TWO bars: moisture (blue) and soil/fertility (brown).

import { CROPS, stageOfDays } from './crops.js';

export const COLS = 4;
export const ROWS = 3;
export const PLOT_W = 227;
export const PLOT_H = 132;
export const PLOT_GAP = 12;
export const ROW_YS = [96, 280, 424];

export function createGarden() {
  const plots = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      plots.push({
        col: c, row: r, crop: null, progress: 0,
        moisture: 50, fertility: 100, wateredToday: false, pop: 0,
        cycleDays: 0, regrowing: false, regrowsLeft: 0,
      });
    }
  }
  return { plots };
}

export function plotAt(garden, col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return garden.plots[row * COLS + col];
}

export function plantIn(plot, cropId) {
  if (plot.crop) return false;
  plot.crop = cropId;
  plot.progress = 0;
  plot.pop = 1;
  plot.cycleDays = CROPS[cropId].days;
  plot.regrowing = false;
  plot.regrowsLeft = CROPS[cropId].regrows || 0;
  return true;
}

// Harvest a READY crop. Regrowing crops (tomato, pea) stay in the bed and
// fruit again after `regrow` days, up to `regrows` extra harvests; every
// harvest still drains the soil by 20 fertility. Returns { id, regrew }.
export function harvestFrom(plot) {
  if (!plot.crop) return null;
  const cropId = plot.crop;
  const crop = CROPS[cropId];
  plot.fertility = Math.max(0, plot.fertility - 20);
  if (crop.regrow && plot.regrowsLeft > 0) {
    plot.regrowsLeft -= 1;
    plot.progress = 0;
    plot.cycleDays = crop.regrow;
    plot.regrowing = true;
    plot.pop = 1;
    return { id: cropId, regrew: true };
  }
  plot.crop = null;
  plot.progress = 0;
  plot.cycleDays = 0;
  plot.regrowing = false;
  plot.regrowsLeft = 0;
  return { id: cropId, regrew: false };
}

export function plotStage(plot) {
  if (!plot.crop) return -1;
  const days = plot.cycleDays || CROPS[plot.crop].days;
  if (plot.regrowing) {
    // A cut-back plant shows as sprout -> flowering -> ready, never seeds.
    if (plot.progress >= days) return 4;
    if (plot.progress <= 0) return 1;
    return 3;
  }
  return stageOfDays(days, plot.progress);
}

export function countReady(garden) {
  return garden.plots.filter((p) => p.crop && plotStage(p) === 4).length;
}

export function countPlanted(garden) {
  return garden.plots.filter((p) => p.crop).length;
}

// ---- drawing ----

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Draw one plant, centred at (cx, cy), size s. Stage 0..4, per-crop shapes.
export function drawPlant(ctx, cropId, stage, cx, cy, s, t) {
  const c = CROPS[cropId];
  const sway = Math.sin(t / 500 + cx * 0.05) * 2;
  ctx.save();
  ctx.translate(cx + sway, cy);
  if (stage === 0) {
    // Seeds: three dots in the soil.
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(-s * 0.16, 0, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.14, s * 0.06, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 1) {
    // Sprout: two small leaves.
    ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(0, s * 0.12); ctx.lineTo(0, -s * 0.1); ctx.stroke();
    leaf(ctx, 0, -s * 0.12, s * 0.34, -0.7, c.leaf);
    leaf(ctx, 0, -s * 0.12, s * 0.34, 0.7, c.leaf);
  } else if (stage === 2) {
    // Growing: taller stem, more leaves.
    ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.06;
    ctx.beginPath(); ctx.moveTo(0, s * 0.16); ctx.lineTo(0, -s * 0.3); ctx.stroke();
    leaf(ctx, 0, -s * 0.05, s * 0.4, -0.8, c.leaf);
    leaf(ctx, 0, -s * 0.15, s * 0.4, 0.8, c.leaf);
    leaf(ctx, 0, -s * 0.28, s * 0.34, -0.5, c.leaf);
  } else if (stage === 3) {
    // Flowering: stem + leaves + a bud / flower in the crop's colour.
    ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.06;
    ctx.beginPath(); ctx.moveTo(0, s * 0.16); ctx.lineTo(0, -s * 0.34); ctx.stroke();
    leaf(ctx, 0, -s * 0.05, s * 0.42, -0.8, c.leaf);
    leaf(ctx, 0, -s * 0.15, s * 0.42, 0.8, c.leaf);
    ctx.fillStyle = cropId === 'sunflower' ? '#f2c230' : '#ffffff';
    ctx.strokeStyle = c.color; ctx.lineWidth = s * 0.03;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * s * 0.14, -s * 0.42 + Math.sin(a) * s * 0.14, s * 0.09, s * 0.06, a, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f2a541';
    ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else {
    // Ready: the crop itself, big and unmistakable.
    if (cropId === 'radish') {
      leaf(ctx, 0, -s * 0.3, s * 0.5, -0.6, c.leaf);
      leaf(ctx, 0, -s * 0.3, s * 0.5, 0.6, c.leaf);
      leaf(ctx, 0, -s * 0.34, s * 0.44, 0, c.leaf);
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(0, s * 0.02, s * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.08, s * 0.08, 0, Math.PI * 2); ctx.fill();
    } else if (cropId === 'lettuce') {
      ctx.fillStyle = c.color;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * 0.16, s * 0.02 + Math.sin(a) * s * 0.14, s * 0.2, s * 0.26, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#a8d94e';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2); ctx.fill();
    } else if (cropId === 'carrot') {
      leaf(ctx, 0, -s * 0.3, s * 0.5, -0.6, c.leaf);
      leaf(ctx, 0, -s * 0.3, s * 0.5, 0.6, c.leaf);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.12); ctx.lineTo(s * 0.18, -s * 0.12);
      ctx.lineTo(0, s * 0.34); ctx.closePath(); ctx.fill();
    } else if (cropId === 'sunflower') {
      ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(0, s * 0.2); ctx.lineTo(0, -s * 0.3); ctx.stroke();
      leaf(ctx, 0, -s * 0.05, s * 0.4, -0.8, c.leaf);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.fillStyle = '#f2c230';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * 0.3, -s * 0.42 + Math.sin(a) * s * 0.3, s * 0.13, s * 0.07, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5d3416';
      ctx.beginPath(); ctx.arc(-s * 0.06, -s * 0.46, s * 0.03, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.07, -s * 0.38, s * 0.03, 0, Math.PI * 2); ctx.fill();
    } else if (cropId === 'tomato') {
      ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(0, s * 0.18); ctx.lineTo(0, -s * 0.34); ctx.stroke();
      leaf(ctx, 0, -s * 0.1, s * 0.4, -0.8, c.leaf);
      leaf(ctx, 0, -s * 0.2, s * 0.4, 0.8, c.leaf);
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(-s * 0.2, -s * 0.05, s * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.2, s * 0.02, s * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-s * 0.26, -s * 0.11, s * 0.05, 0, Math.PI * 2); ctx.fill();
    } else if (cropId === 'pea') {
      // Trellised pea: crossed sticks behind the vine, pods hanging.
      ctx.strokeStyle = '#8a5f3c'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.2); ctx.lineTo(s * 0.28, -s * 0.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.3, s * 0.2); ctx.lineTo(-s * 0.28, -s * 0.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.34, -s * 0.1); ctx.lineTo(s * 0.34, -s * 0.1); ctx.stroke();
      ctx.strokeStyle = c.leaf; ctx.lineWidth = s * 0.05;
      ctx.beginPath(); ctx.moveTo(0, s * 0.18); ctx.lineTo(0, -s * 0.34); ctx.stroke();
      leaf(ctx, 0, -s * 0.1, s * 0.38, -0.8, c.leaf);
      leaf(ctx, 0, -s * 0.2, s * 0.38, 0.8, c.leaf);
      // Hanging pods: plump green ellipses with a pale seam.
      ctx.fillStyle = c.color;
      for (const [px, py, rot] of [[-s * 0.16, -s * 0.08, 0.5], [s * 0.16, 0.02, -0.4], [0, -s * 0.26, 0.15]]) {
        ctx.save();
        ctx.translate(px, py); ctx.rotate(rot);
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.09, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a8d94e'; ctx.lineWidth = s * 0.02;
        ctx.beginPath(); ctx.moveTo(0, -s * 0.16); ctx.lineTo(0, s * 0.16); ctx.stroke();
        ctx.restore();
      }
    } else if (cropId === 'strawberry') {
      // Three heart-shaped berries with seed dots, under a leaf canopy.
      leaf(ctx, 0, -s * 0.3, s * 0.5, -0.7, c.leaf);
      leaf(ctx, 0, -s * 0.3, s * 0.5, 0.7, c.leaf);
      leaf(ctx, 0, -s * 0.34, s * 0.44, 0, c.leaf);
      for (const [bx, by, br] of [[-s * 0.2, -s * 0.02, s * 0.17], [s * 0.2, 0.04, s * 0.17], [0, -s * 0.24, s * 0.15]]) {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(bx - br, by - br * 0.4);
        ctx.quadraticCurveTo(bx - br * 1.1, by + br * 0.9, bx, by + br);
        ctx.quadraticCurveTo(bx + br * 1.1, by + br * 0.9, bx + br, by - br * 0.4);
        ctx.quadraticCurveTo(bx, by - br * 0.9, bx - br, by - br * 0.4);
        ctx.fill();
        ctx.fillStyle = '#ffd9de';
        for (const [sx, sy] of [[-br * 0.4, 0], [br * 0.35, br * 0.3], [0, br * 0.55]]) {
          ctx.beginPath(); ctx.arc(bx + sx, by + sy, s * 0.02, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (cropId === 'pumpkin') {
      leaf(ctx, -s * 0.2, -s * 0.2, s * 0.4, -0.9, c.leaf);
      leaf(ctx, s * 0.2, -s * 0.2, s * 0.4, 0.9, c.leaf);
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.38, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c85f0e'; ctx.lineWidth = s * 0.03;
      ctx.beginPath(); ctx.moveTo(-s * 0.14, -s * 0.2); ctx.quadraticCurveTo(-s * 0.2, s * 0.06, -s * 0.14, s * 0.32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.14, -s * 0.2); ctx.quadraticCurveTo(s * 0.2, s * 0.06, s * 0.14, s * 0.32); ctx.stroke();
      ctx.strokeStyle = '#3f7d32'; ctx.lineWidth = s * 0.05;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.22); ctx.quadraticCurveTo(s * 0.06, -s * 0.34, 0, -s * 0.4); ctx.stroke();
    }
  }
  ctx.restore();
}

// Soil colour encodes moisture (research rule): dry soil is pale and dusty,
// watered soil is dark and rich. Golden Hour: warm amber tones throughout.
function soilColor(plot, pal) {
  if (!plot.crop) return plot.moisture >= 25 ? pal.soil : '#a87c4e';
  const f = plot.moisture / 100;
  const dry = [168, 124, 78];
  const wet = [96, 58, 32];
  const c = dry.map((d, i) => Math.round(d + (wet[i] - d) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Draw one bed: soil, moisture bar, SOIL bar, fertility dots, the plant,
// ready glow. Golden Hour: a long soft shadow falls to the lower-right.
// Two bars at the bottom: moisture (blue) over soil/fertility (brown) —
// the soil bar is what carries between days, and it only moves when a crop
// is harvested or the bed is composted.
export function drawPlot(ctx, plot, x, y, pal, t, hover) {
  const pop = plot.pop > 0 ? 1 + plot.pop * 0.15 : 1;
  // Long soft shadow (sun low, from the upper-left).
  roundRect(ctx, x + 12, y + 10, PLOT_W, PLOT_H, 14);
  ctx.fillStyle = 'rgba(90,40,10,0.20)';
  ctx.fill();
  roundRect(ctx, x, y, PLOT_W, PLOT_H, 14);
  ctx.fillStyle = pal.bed;
  ctx.fill();
  ctx.strokeStyle = hover ? '#fff3c4' : 'rgba(0,0,0,0.18)';
  ctx.lineWidth = hover ? 4 : 2;
  ctx.stroke();
  // Inner soil — colour says dry vs watered at a glance.
  roundRect(ctx, x + 8, y + 8, PLOT_W - 16, PLOT_H - 16, 10);
  ctx.fillStyle = soilColor(plot, pal);
  ctx.fill();
  // Soil rows.
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 8 + (PLOT_H - 16) * i / 3);
    ctx.lineTo(x + PLOT_W - 14, y + 8 + (PLOT_H - 16) * i / 3);
    ctx.stroke();
  }
  // Water sparkle overlay on wet soil: moisture you can see.
  if (plot.moisture >= 60) {
    for (let i = 0; i < 4; i++) {
      const sx = x + 24 + ((i * 47 + 13) % (PLOT_W - 48));
      const sy = y + 20 + ((i * 31 + 7) % (PLOT_H - 56));
      const tw = 0.45 + 0.4 * Math.sin(t / 280 + i * 1.7 + x);
      ctx.fillStyle = `rgba(180,225,255,${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx, sy + 4);
      ctx.lineTo(sx - 3, sy);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (plot.crop) {
    const stage = plotStage(plot);
    ctx.save();
    ctx.translate(x + PLOT_W / 2, y + PLOT_H / 2 + 8);
    ctx.scale(pop, pop);
    ctx.translate(-(x + PLOT_W / 2), -(y + PLOT_H / 2 + 8));
    if (stage === 4) {
      ctx.save();
      ctx.shadowColor = '#ffe066';
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(255,224,102,0.25)';
      ctx.beginPath(); ctx.arc(x + PLOT_W / 2, y + PLOT_H / 2, 52, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Long plant shadow, stretched to the lower-right by the low sun.
    if (stage >= 1) {
      ctx.fillStyle = 'rgba(90,40,10,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + PLOT_W / 2 + 22, y + PLOT_H / 2 + 34, 30, 7, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPlant(ctx, plot.crop, stage, x + PLOT_W / 2, y + PLOT_H / 2 + 6, 88, t);
    ctx.restore();
    // Regrowing tag (top-left) — this plant fruits again in 2 days.
    if (plot.regrowing) {
      ctx.fillStyle = '#7cc46a';
      roundRect(ctx, x + 10, y + 10, 62, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#1e3d1a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('REGROW', x + 41, y + 23);
    }
    // Ready badge.
    if (stage === 4) {
      ctx.fillStyle = '#ffe066';
      roundRect(ctx, x + PLOT_W - 64, y + 10, 56, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#5d3416';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('READY', x + PLOT_W - 36, y + 23);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('empty bed', x + PLOT_W / 2, y + PLOT_H / 2);
  }
  // Moisture bar (blue) above the SOIL bar (brown) along the bottom.
  // The soil bar is the bed's long memory: it only drops on harvest and
  // only rises with compost, so it shows soil carrying between days.
  const barW = PLOT_W - 28;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, x + 14, y + PLOT_H - 28, barW, 7, 3); ctx.fill();
  ctx.fillStyle = plot.moisture >= 25 ? '#5db8e8' : '#d98a4a';
  roundRect(ctx, x + 14, y + PLOT_H - 28, barW * plot.moisture / 100, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, x + 14, y + PLOT_H - 16, barW, 7, 3); ctx.fill();
  ctx.fillStyle = plot.fertility >= 50 ? '#a0784a' : '#c98a3d';
  roundRect(ctx, x + 14, y + PLOT_H - 16, barW * plot.fertility / 100, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  // Drawn water droplet (no emoji font on the render machine).
  ctx.fillStyle = '#7fc4f2';
  ctx.beginPath();
  ctx.arc(x + 20, y + PLOT_H - 36, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 20, y + PLOT_H - 44);
  ctx.lineTo(x + 15, y + PLOT_H - 34);
  ctx.lineTo(x + 25, y + PLOT_H - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8be28b';
  const dots = Math.round(plot.fertility / 25);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x + 40 + i * 12, y + PLOT_H - 38, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i < dots ? '#8be28b' : 'rgba(255,255,255,0.25)';
    ctx.fill();
  }
}
