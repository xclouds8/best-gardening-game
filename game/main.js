// main.js — Sunpatch Garden: game loop, input, screens, staged screenshots.
// Vanilla JS, no engine, no network. Written from scratch for the make.fun
// best-gardening-game bounty. Screens: title -> play -> day end -> season end
// -> year complete. Staged shots via ?shot=cover|harvest|season|title.
// GOLDEN HOUR v2: 12 big beds, a gardener IN the garden with a large watering
// can, fence + stone path + scarecrow + rain barrel, weather forecast and a
// Market Order in the right panel, P/Esc pause.
// v3: the gardener is SMALL and stands INSIDE the 52px stone-path gap (never
// over a bed); a compost bin with a visible level sits on the path; tomato
// and pea regrow after harvest; pea + strawberry make 8 crops; every bed
// shows a moisture bar over a soil bar, and the inspector prints Soil %.
// v4 (layout only): slimmer 230px right panel, bigger key fonts, cover
// staged with 3 READY beds, bigger gardener with a fatter pour.

import { CROPS, CROP_ORDER, sellPrice, STAGE_NAMES, pluralOf } from './crops.js';
import {
  createGarden, plotAt, plantIn, harvestFrom, plotStage, drawPlot,
  COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP, ROW_YS, countReady, countPlanted,
} from './garden.js';
import {
  waterPlot, compostPlot, endDayPlot, growsToday, yieldMultiplier, COMPOST_COST,
  COMPOST_BIN_MAX, COMPOST_PER_HARVEST, COMPOST_PER_MORNING, COMPOST_USE,
} from './water.js';
import { SEASONS, DAYS_PER_SEASON, seasonOf, dayInSeason, starCropOf, paletteOf, weatherOf } from './season.js';
import { createInventory, buySeed, useSeed, addHarvest, seedCount, sellAll, basketValue } from './inventory.js';
import { audio } from './audio.js';
import * as hud from './hud.js';

// The gardener stands ON the stone path between bed rows 0 and 1 (y 228-280),
// small enough to fit the gap: feet at y=280, head at y~232, never over a bed.
const GARDENER_X = 690;
const GARDENER_Y = 280;
// Compost bin top-left on the stone path (left end, beside the scarecrow).
const COMPOST_X = 112;
const COMPOST_Y = 232;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const BEST_KEY = 'sunpatch-garden-best';

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ }
}

// One Market Order for the year: deliver 3 tomatoes by Summer day 5.
function newOrder() {
  return { crop: 'tomato', qty: 3, reward: 25, dueDay: 5, dueSeason: 'Summer', dueYearDay: 9, delivered: false, expired: false };
}

function newGame() {
  return {
    screen: 'title',
    yearDay: 0,
    season: 'Spring',
    garden: createGarden(),
    inv: createInventory(),
    order: newOrder(),
    can: { charges: 12, max: 12 },
    compost: { level: 50, max: COMPOST_BIN_MAX },
    paused: false,
    tool: 'water',
    selectedSeed: 'radish',
    mouse: { x: 0, y: 0, inside: false },
    hoverPlot: null,
    hint: 'Click a bed to water it — wet soil grows overnight.',
    message: 'Welcome to Sunpatch Garden! Plant something to begin.',
    best: loadBest(),
    prevSeason: null,
    dayReport: { grew: 0, ready: 0, dry: 0, weatherNote: '' },
    floaters: [],
    droplets: [],
    t: 0,
    staged: null,
  };
}

let s = newGame();

function plotXY(col, row) {
  return { x: hud.GARDEN_X + col * (PLOT_W + PLOT_GAP), y: ROW_YS[row] };
}

function plotFromPoint(x, y) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = plotXY(c, r);
      if (x >= p.x && x <= p.x + PLOT_W && y >= p.y && y <= p.y + PLOT_H) return plotAt(s.garden, c, r);
    }
  }
  return null;
}

function floater(x, y, text, color) {
  s.floaters.push({ x, y, text, color, life: 1 });
}

function say(msg) {
  s.message = msg;
  if (statusEl) statusEl.textContent = msg;
}

// ---- actions ----

function doPlant(plot) {
  const id = s.selectedSeed;
  const c = CROPS[id];
  if (plot.crop) { say(`${c.name} needs an empty bed — this one is taken.`); audio.error(); return; }
  if (seedCount(s.inv, id) <= 0) {
    say(`No ${c.name} seeds left — buy more in the seed shop below.`);
    audio.error();
    return;
  }
  useSeed(s.inv, id);
  plantIn(plot, id);
  audio.plant();
  const c2 = CROPS[id];
  say(`${c.name} planted — water it to grow. Ready in ${c2.days}d${c2.regrow ? `, regrows in ${c2.regrow}d` : ''}.`);
  s.hint = 'Now water it — wet soil grows overnight.';
}

function doWater(plot) {
  if (s.can.charges <= 0) {
    say('The can is empty — it refills each morning.');
    audio.error();
    return;
  }
  s.can.charges -= 1;
  waterPlot(plot);
  audio.water();
  const p = plotXY(plot.col, plot.row);
  for (let i = 0; i < 8; i++) {
    s.droplets.push({
      x: p.x + PLOT_W / 2 + (Math.random() - 0.5) * 70,
      y: p.y + 10, vy: 90 + Math.random() * 60, life: 0.7,
    });
  }
  say(plot.crop ? `${CROPS[plot.crop].name} watered — moisture ${Math.round(plot.moisture)}%.` : 'Bed watered — ready for seeds.');
  s.hint = 'Wet soil grows overnight. Dry soil sleeps.';
}

function doHarvest(plot) {
  if (!plot.crop) { say('Nothing to harvest here yet.'); audio.error(); return; }
  if (plotStage(plot) !== 4) {
    say(`${CROPS[plot.crop].name} is ${STAGE_NAMES[plotStage(plot)].toLowerCase()} — not ready yet.`);
    audio.error();
    return;
  }
  // Value first: the crop pays for the soil it grew in, before the harvest
  // drains that soil by 20 fertility.
  const value = Math.max(1, Math.round(sellPrice(plot.crop, s.season) * yieldMultiplier(plot)));
  const res = harvestFrom(plot);
  const id = res.id;
  addHarvest(s.inv, id, value);
  audio.harvest();
  // Harvest scraps go in the compost bin.
  s.compost.level = Math.min(s.compost.max, s.compost.level + COMPOST_PER_HARVEST);
  const p = plotXY(plot.col, plot.row);
  floater(p.x + PLOT_W / 2, p.y + 20, `+1 ${CROPS[id].name}`, '#3f7d32');
  say(
    res.regrew
      ? `${CROPS[id].name} in the basket (${value}g) — it regrows in ${CROPS[id].regrow}d!`
      : `${CROPS[id].name} in the basket (worth ${value}g) — Sell All to cash in${sellPrice(id, s.season) > CROPS[id].sell ? ' — season star ×2!' : ''}.`,
  );
  // Market Order delivery: enough of the ordered crop harvested.
  const o = s.order;
  if (!o.delivered && !o.expired && id === o.crop && s.inv.harvested[id] >= o.qty) {
    o.delivered = true;
    s.inv.coins += o.reward;
    s.inv.earned += o.reward;
    floater(p.x + PLOT_W / 2, p.y + 44, `Order +${o.reward} coins`, '#3f7d32');
    say(`Market Order delivered! ${o.qty} ${pluralOf(id)} — +${o.reward} coins.`);
    audio.coin();
  }
  if (s.inv.earned > s.best) { s.best = s.inv.earned; saveBest(s.best); }
}

function doSellAll() {
  const value = sellAll(s.inv);
  if (value <= 0) {
    say('The basket is empty — harvest a READY crop first.');
    audio.error();
    return;
  }
  audio.coin();
  say(`Sold the whole basket for ${value} coins!`);
  if (s.inv.earned > s.best) { s.best = s.inv.earned; saveBest(s.best); }
}

function doCompost(plot) {
  if (s.inv.coins < COMPOST_COST) { say(`Compost costs ${COMPOST_COST} coins — not enough.`); audio.error(); return; }
  if (plot.fertility >= 100) { say('This soil is already rich.'); return; }
  if (s.compost.level < COMPOST_USE) {
    say(`Compost bin too low (${Math.round(s.compost.level)}%) — harvest to fill it.`);
    audio.error();
    return;
  }
  s.inv.coins -= COMPOST_COST;
  s.compost.level -= COMPOST_USE;
  compostPlot(plot);
  audio.plant();
  say(`Compost added — soil ${Math.round(plot.fertility)}% (bin ${Math.round(s.compost.level)}%). Rich soil pays more.`);
}

function endDay() {
  if (s.screen !== 'play') return;
  const wasLastDay = dayInSeason(s.yearDay) === DAYS_PER_SEASON;
  let grew = 0;
  let dry = 0;
  for (const plot of s.garden.plots) {
    if (plot.crop) {
      if (growsToday(plot)) {
        plot.progress = Math.min(CROPS[plot.crop].days, plot.progress + 1);
        grew++;
      }
      if (plot.moisture < 25) dry++;
    }
    endDayPlot(plot);
  }
  s.yearDay += 1;
  s.season = seasonOf(s.yearDay);
  // The can refills every morning, and the compost bin gains overnight.
  s.can.charges = s.can.max;
  s.compost.level = Math.min(s.compost.max, s.compost.level + COMPOST_PER_MORNING);
  // Weather of the new day: Rain soaks every bed, Sunny dries soil faster.
  const w = weatherOf(s.yearDay);
  let weatherNote = '';
  if (w === 'Rain') {
    for (const plot of s.garden.plots) plot.moisture = Math.min(100, plot.moisture + 40);
    weatherNote = 'Rain soaked every bed (+40 moisture).';
  } else if (w === 'Sunny') {
    for (const plot of s.garden.plots) plot.moisture = Math.max(0, plot.moisture - 10);
    weatherNote = 'Sunny day — the soil dries a little faster.';
  }
  // Market Order expiry.
  const o = s.order;
  if (!o.delivered && !o.expired && s.yearDay > o.dueYearDay) {
    o.expired = true;
    weatherNote += ' The Market Order expired.';
  }
  s.dayReport = { grew, ready: countReady(s.garden), dry, weatherNote };
  if (s.yearDay >= DAYS_PER_SEASON * SEASONS.length) {
    s.screen = 'over';
    audio.season();
    say(`A full year in the garden — ${s.inv.earned} coins earned.`);
  } else if (wasLastDay) {
    s.prevSeason = SEASONS[(SEASONS.indexOf(s.season) + SEASONS.length - 1) % SEASONS.length];
    s.screen = 'seasonend';
    audio.season();
    say(`${s.prevSeason} is over — welcome, ${s.season}!`);
  } else {
    s.screen = 'dayend';
    audio.endDay();
    say(`Day ${dayInSeason(s.yearDay)} of ${s.season}. ${grew} plants grew. Compost bin ${Math.round(s.compost.level)}%.`);
  }
}

function startGame() {
  s = newGame();
  s.screen = 'play';
  audio.unlock();
  audio.startPad();
  say('Plant a seed, water it, and end the day to watch it grow.');
}

function advance() {
  if (s.screen === 'title') startGame();
  else if (s.screen === 'dayend' || s.screen === 'seasonend') { s.screen = 'play'; say('A new day in the garden.'); }
  else if (s.screen === 'over') startGame();
}

function togglePause() {
  if (s.screen !== 'play') return;
  s.paused = !s.paused;
  say(s.paused ? 'Paused — press P to keep gardening.' : 'Back to the garden.');
}

// ---- input ----

function toGameCoords(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) / r.width) * hud.W,
    y: ((ev.clientY - r.top) / r.height) * hud.H,
  };
}

canvas.addEventListener('mousemove', (ev) => {
  const p = toGameCoords(ev);
  s.mouse = { x: p.x, y: p.y, inside: true };
  s.hoverPlot = s.screen === 'play' ? plotFromPoint(p.x, p.y) : null;
});

canvas.addEventListener('mouseleave', () => { s.mouse.inside = false; s.hoverPlot = null; });

canvas.addEventListener('click', (ev) => {
  audio.unlock();
  const p = toGameCoords(ev);
  s.mouse = { x: p.x, y: p.y, inside: true };
  if (s.screen !== 'play') { advance(); return; }
  if (s.paused) return;
  // Mute.
  if (hud.inRect(p.x, p.y, hud.muteRect())) {
    s.muted = audio.toggleMute();
    return;
  }
  // Compost bin on the stone path: click it to read its level.
  if (hud.inRect(p.x, p.y, hud.compostBinRect())) {
    say(`Compost bin: ${Math.round(s.compost.level)}% — harvest crops to fill it, then feed a tired bed.`);
    return;
  }
  // Tool belt.
  for (let i = 0; i < hud.TOOLS.length; i++) {
    if (hud.inRect(p.x, p.y, hud.toolRect(i))) {
      s.tool = hud.TOOLS[i].id;
      s.hint = {
        plant: 'Click an empty bed to plant the seed in hand.',
        water: 'Click a bed to water it — wet soil grows overnight.',
        harvest: 'Click a READY crop to harvest it for coins.',
        compost: 'Click a tired bed to feed the soil (3 coins, 20% bin).',
      }[s.tool];
      audio.plant();
      return;
    }
  }
  // Seed shop: buy button first, then column select.
  for (let i = 0; i < CROP_ORDER.length; i++) {
    if (hud.inRect(p.x, p.y, hud.buyRect(i))) {
      const id = CROP_ORDER[i];
      if (buySeed(s.inv, id)) { audio.coin(); say(`Bought 1 ${CROPS[id].name} seed.`); }
      else { audio.error(); say(`Not enough coins for ${CROPS[id].name} seeds.`); }
      return;
    }
    if (hud.inRect(p.x, p.y, hud.seedColRect(i))) {
      s.selectedSeed = CROP_ORDER[i];
      s.tool = 'plant';
      say(`${CROPS[s.selectedSeed].name} selected — click an empty bed to plant.`);
      audio.plant();
      return;
    }
  }
  // Sell All.
  if (hud.inRect(p.x, p.y, hud.sellAllRect())) { doSellAll(); return; }
  // End Day.
  if (hud.inRect(p.x, p.y, hud.endDayRect())) { endDay(); return; }
  // Beds.
  const plot = plotFromPoint(p.x, p.y);
  if (plot) {
    if (s.tool === 'plant') doPlant(plot);
    else if (s.tool === 'water') doWater(plot);
    else if (s.tool === 'harvest') doHarvest(plot);
    else if (s.tool === 'compost') doCompost(plot);
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyP' || ev.code === 'Escape') {
    ev.preventDefault();
    togglePause();
    return;
  }
  if (ev.code === 'KeyM') { s.muted = audio.toggleMute(); return; }
  if (s.paused) return;
  if (ev.code === 'KeyX') { if (s.screen === 'play') doSellAll(); return; }
  if (ev.code === 'Space' || ev.code === 'Enter') {
    ev.preventDefault();
    if (s.screen === 'play') endDay();
    else advance();
    return;
  }
  if (s.screen !== 'play') return;
  const toolKeys = { Digit1: 'plant', Digit2: 'water', Digit3: 'harvest', Digit4: 'compost' };
  if (toolKeys[ev.code]) { s.tool = toolKeys[ev.code]; return; }
  const seedKeys = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, KeyT: 4, KeyY: 5, KeyU: 6, KeyI: 7 };
  if (seedKeys[ev.code] !== undefined) {
    s.selectedSeed = CROP_ORDER[seedKeys[ev.code]];
    s.tool = 'plant';
    const c = CROPS[s.selectedSeed];
    say(`${c.name} selected — ${c.days}d${c.regrow ? `, regrows in ${c.regrow}d` : ''}.`);
    return;
  }
});

// ---- staged screenshots (?shot=...) ----

function stagePlot(col, row, cropId, progress, moisture, fertility, opts = {}) {
  const plot = plotAt(s.garden, col, row);
  plot.crop = cropId;
  plot.progress = progress;
  plot.moisture = moisture;
  plot.fertility = fertility;
  plot.pop = 0;
  plot.cycleDays = opts.cycleDays || CROPS[cropId].days;
  plot.regrowing = !!opts.regrowing;
  plot.regrowsLeft = opts.regrowsLeft ?? (CROPS[cropId].regrows || 0);
}

function stageShot(shot) {
  s.screen = 'play';
  s.staged = shot;
  s.mouse.inside = true;
  if (shot === 'cover') {
    // Summer, day 3: every growth stage visible at once, gardener watering
    // a READY tomato, full HUD (calendar + weather + market order + seeds).
    // v4: only 3 of 12 beds READY — the rest show seed / sprout / growing /
    // flowering, so the garden reads as growing, not harvested. The
    // inspector stays OFF (hoverPlot null): the slim panel shows the garden
    // summary, and the watering-can cursor hovers the READY tomato.
    s.yearDay = 7;
    s.season = 'Summer';
    s.tool = 'water';
    s.selectedSeed = 'tomato';
    s.can.charges = 11;
    s.compost.level = 65;
    s.inv.coins = 86; s.inv.earned = 74; s.inv.basketGold = 90;
    s.inv.seeds = { radish: 4, lettuce: 3, carrot: 2, strawberry: 2, pea: 1, sunflower: 2, tomato: 1, pumpkin: 1 };
    s.inv.harvested = { radish: 3, lettuce: 2, carrot: 1, strawberry: 0, pea: 0, sunflower: 0, tomato: 1, pumpkin: 0 };
    stagePlot(0, 0, 'radish', 1, 80, 100);
    stagePlot(1, 0, 'lettuce', 0, 65, 90);
    stagePlot(2, 0, 'pea', 3, 40, 80);
    stagePlot(3, 0, 'tomato', 4, 85, 95);
    stagePlot(0, 1, 'strawberry', 1, 30, 75);
    stagePlot(1, 1, 'sunflower', 3, 75, 90);
    stagePlot(2, 1, 'tomato', 4, 70, 85);
    stagePlot(3, 1, 'pumpkin', 3, 65, 80);
    stagePlot(0, 2, 'pumpkin', 5, 80, 95);
    stagePlot(1, 2, 'carrot', 2, 85, 100);
    stagePlot(2, 2, 'sunflower', 3, 75, 90);
    stagePlot(3, 2, 'pea', 1, 20, 60, { regrowing: true, cycleDays: 2, regrowsLeft: 1 });
    const p = plotXY(2, 1);
    s.mouse.x = p.x + PLOT_W / 2;
    s.mouse.y = p.y + PLOT_H / 2;
    s.hoverPlot = null;
    s.message = 'Water the beds, harvest what is READY.';
  } else if (shot === 'harvest') {
    // Autumn, day 4: beds full of READY crops, basket full.
    s.yearDay = 13;
    s.season = 'Autumn';
    s.tool = 'harvest';
    s.selectedSeed = 'pumpkin';
    s.can.charges = 8;
    s.compost.level = 80;
    s.inv.coins = 265; s.inv.earned = 235; s.inv.basketGold = 444;
    s.order.delivered = true; // order filled (+25) — basket full, harvest time
    s.inv.seeds = { radish: 2, lettuce: 1, carrot: 1, strawberry: 1, pea: 1, sunflower: 0, tomato: 2, pumpkin: 0 };
    s.inv.harvested = { radish: 6, lettuce: 4, carrot: 5, strawberry: 2, pea: 1, sunflower: 3, tomato: 4, pumpkin: 2 };
    const ready = [
      ['pumpkin', 5], ['pumpkin', 5], ['carrot', 3], ['tomato', 4],
      ['lettuce', 3], ['pumpkin', 5], ['carrot', 3], ['tomato', 4],
      ['pumpkin', 5], ['strawberry', 3], ['pea', 4], ['sunflower', 4],
    ];
    ready.forEach(([id, prog], i) => {
      stagePlot(i % COLS, Math.floor(i / COLS), id, prog, 55 + ((i * 13) % 40), 70 + ((i * 7) % 30));
    });
    const p = plotXY(3, 2);
    s.mouse.x = p.x + PLOT_W / 2;
    s.mouse.y = p.y + PLOT_H / 2;
    s.hoverPlot = plotAt(s.garden, 3, 2);
    s.message = 'Autumn harvest! Everything READY — click a crop to collect it.';
  } else if (shot === 'season') {
    // Season change: Summer -> Autumn, overlay over the autumn garden.
    s.yearDay = 10;
    s.season = 'Autumn';
    s.prevSeason = 'Summer';
    s.screen = 'seasonend';
    s.tool = 'water';
    s.can.charges = 10;
    s.compost.level = 45;
    s.inv.coins = 132; s.inv.earned = 118; s.inv.basketGold = 174;
    s.inv.seeds = { radish: 3, lettuce: 2, carrot: 2, strawberry: 1, pea: 1, sunflower: 1, tomato: 1, pumpkin: 2 };
    s.inv.harvested = { radish: 4, lettuce: 3, carrot: 2, strawberry: 1, pea: 0, sunflower: 2, tomato: 2, pumpkin: 0 };
    stagePlot(0, 0, 'pumpkin', 2, 70, 100);
    stagePlot(1, 0, 'carrot', 2, 65, 90);
    stagePlot(2, 0, 'tomato', 3, 60, 85);
    stagePlot(3, 0, 'sunflower', 4, 75, 90);
    stagePlot(0, 1, 'pumpkin', 1, 60, 95);
    stagePlot(1, 1, 'strawberry', 2, 65, 85);
    stagePlot(2, 1, 'carrot', 1, 55, 85);
    stagePlot(3, 1, 'pea', 2, 60, 80);
    const p = plotXY(0, 0);
    s.mouse.x = p.x + PLOT_W / 2;
    s.mouse.y = p.y + PLOT_H / 2;
    s.message = 'Autumn arrives — Pumpkin is the new star crop.';
  } else if (shot === 'title') {
    s.screen = 'title';
    s.best = 0; // fresh profile: no stale best score in the shot
  }
}

// ---- render ----

function drawBackground(ctx, pal, now) {
  // Golden-hour grass + a warm wash of low sun from the upper-left.
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 0, hud.W, hud.H);
  const glow = ctx.createRadialGradient(150, 90, 20, 150, 90, 420);
  glow.addColorStop(0, 'rgba(255,205,110,0.35)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, hud.W, hud.H);
  // Grass tufts in the thin margins.
  ctx.fillStyle = pal.grassDark;
  for (let i = 0; i < 14; i++) {
    const gy = 90 + i * 34;
    ctx.beginPath(); ctx.arc(8, gy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hud.W - 8, gy + 16, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Fence along the top of the garden, sunflowers behind it.
  hud.drawSunflowerRow(ctx, [330, 620, 900], 100);
  hud.drawFence(ctx, hud.GARDEN_X, hud.PANEL_X - 16, 64, 94);
  // Stone path between bed rows 0 and 1 (y 228-280) — where the gardener
  // stands, the scarecrow watches, and the compost bin + rain barrel sit.
  hud.drawStonePath(ctx, hud.GARDEN_X, hud.PANEL_X - 16, 228, 280);
  // Scarecrow at the left end of the path, rain barrel at the right end.
  hud.drawScarecrow(ctx, 64, 280);
  hud.drawRainBarrel(ctx, 952, 236, 46, 44);
  // Compost bin on the path, left end, with its level on show.
  hud.drawCompostBin(ctx, COMPOST_X, COMPOST_Y, s.compost.level);
}

function render(now) {
  s.t = now;
  const pal = paletteOf(s.season);
  ctx.clearRect(0, 0, hud.W, hud.H);
  if (s.screen === 'title') {
    hud.drawTitle(ctx, s, pal);
    return;
  }
  drawBackground(ctx, pal, now);
  // Beds.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const plot = plotAt(s.garden, c, r);
      const p = plotXY(c, r);
      if (plot.pop > 0) plot.pop = Math.max(0, plot.pop - 0.03);
      drawPlot(ctx, plot, p.x, p.y, pal, now, s.hoverPlot === plot);
    }
  }
  // The gardener, IN the garden, mid-watering on the stone path — v4 scale
  // 1.2 (head just under row 0), big can, fat pour onto the bed below-left.
  hud.drawGardenerPath(ctx, GARDENER_X, GARDENER_Y, now, 1.2);
  // Warm golden-hour wash over the whole scene.
  const wash = ctx.createLinearGradient(0, 0, hud.W, hud.H);
  wash.addColorStop(0, 'rgba(255,180,80,0.10)');
  wash.addColorStop(1, 'rgba(255,180,80,0.02)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, hud.W, hud.H);
  hud.drawTopBar(ctx, s, pal);
  hud.drawRightPanel(ctx, s, pal);
  hud.drawBottomBar(ctx, s, pal, now);
  // Droplets.
  for (const d of s.droplets) {
    ctx.fillStyle = 'rgba(127,196,242,0.9)';
    ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Floaters.
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (s.screen === 'play' && !s.paused) hud.drawCursor(ctx, s);
  if (s.paused) hud.drawPaused(ctx, s);
  else if (s.screen === 'dayend') hud.drawDayEnd(ctx, s);
  else if (s.screen === 'seasonend') hud.drawSeasonEnd(ctx, s);
  else if (s.screen === 'over') hud.drawGameOver(ctx, s);
}

function frame(now) {
  if (!s.paused) {
    for (const d of s.droplets) { d.y += d.vy * 0.016; d.life -= 0.016; }
    s.droplets = s.droplets.filter((d) => d.life > 0);
    for (const f of s.floaters) { f.y -= 0.6; f.life -= 0.015; }
    s.floaters = s.floaters.filter((f) => f.life > 0);
  }
  render(now);
  requestAnimationFrame(frame);
}

// ---- debug / test hooks ----

window.GARDEN = {
  debugState() {
    return {
      screen: s.screen,
      season: s.season,
      yearDay: s.yearDay,
      dayInSeason: dayInSeason(s.yearDay),
      weather: weatherOf(s.yearDay),
      paused: s.paused,
      can: { ...s.can },
      compost: { ...s.compost },
      coins: s.inv.coins,
      earned: s.inv.earned,
      basketGold: s.inv.basketGold || 0,
      planted: countPlanted(s.garden),
      ready: countReady(s.garden),
      tool: s.tool,
      selectedSeed: s.selectedSeed,
      seeds: { ...s.inv.seeds },
      harvested: { ...s.inv.harvested },
      order: { ...s.order, progress: s.inv.harvested[s.order.crop] || 0 },
      stages: s.garden.plots.map((p) => (p.crop ? `${p.crop}:${plotStage(p)}${p.regrowing ? 'R' : ''}` : 'empty')),
      soil: s.garden.plots.map((p) => `${Math.round(p.moisture)}/${Math.round(p.fertility)}`),
    };
  },
  state: () => s,
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
