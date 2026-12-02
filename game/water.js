// water.js — water and soil carry between days. Sunpatch Garden, from scratch.
// Moisture is the day-to-day memory of the garden: watering today still helps
// tomorrow, and a dry plot simply does not grow. Fertility is the season-long
// memory: every harvest drains the soil, compost puts it back.
// v3: the compost BIN is the visible stock of that compost. Harvesting drops
// scraps in (+10) and every morning adds +10; feeding a tired bed spends 20
// from the bin. The bin lives on the stone path, with its level on show.

export const WATER_PER_POUR = 60;
export const MOISTURE_DECAY_PER_DAY = 25;
export const GROW_MIN_MOISTURE = 25;
export const FERTILITY_PER_HARVEST = 20;
export const COMPOST_GAIN = 40;
export const COMPOST_COST = 3;
export const COMPOST_BIN_MAX = 100;
export const COMPOST_PER_HARVEST = 10;
export const COMPOST_PER_MORNING = 10;
export const COMPOST_USE = 20;

export function waterPlot(plot) {
  plot.moisture = Math.min(100, plot.moisture + WATER_PER_POUR);
  plot.wateredToday = true;
}

export function compostPlot(plot) {
  plot.fertility = Math.min(100, plot.fertility + COMPOST_GAIN);
}

// End-of-day tick: moisture drains, the watered-today flag resets.
// Fertility does NOT reset — soil is the long memory.
export function endDayPlot(plot) {
  plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY_PER_DAY);
  plot.wateredToday = false;
}

// A plant grows one day only if its soil is wet enough. Dry soil = no growth.
export function growsToday(plot) {
  return plot.moisture >= GROW_MIN_MOISTURE;
}

// Harvest yield scales with fertility: rich soil pays full price, tired soil less.
export function yieldMultiplier(plot) {
  return 0.5 + plot.fertility / 200;
}
